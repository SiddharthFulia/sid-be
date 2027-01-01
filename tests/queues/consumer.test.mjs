// What the server works on itself: answers of the agents, which keep their state in swarm_runs, and the nightly check.
import assert from 'node:assert/strict';
import net from 'node:net';
import { afterEach, test } from 'node:test';
import { person, sleep, stand } from './stand.mjs';

let s, people = 0;
afterEach(() => s?.close());
const someone = () => { people += 1; return { 'x-workspace-key': person(people), 'x-real-ip': `198.51.100.${people}` }; };
const say = async (who, text, chatId) => { const r = await s.call('POST', '/api/swarm/messages', { text, ...(chatId && { chatId }) }, who); assert.equal(r.code, 202, r.text); return { runId: r.data.run.runId, chatId: r.data.chat.chatId }; };
const run = (id) => s.db.prepare('SELECT * FROM swarm_runs WHERE runId = ?').get(id);
// The agents have no row in `messages`: swarm_runs is their message (services/queues/README.md).
const STATE = { queued: 'queued', running: 'processing', done: 'finished', failed: 'failed', stopped: 'stopped' };
const line = (id) => { const r = run(id); return { state: STATE[r.status], attempt: r.attempt }; };
const answers = (id) => s.db.prepare("SELECT count(*) n FROM chat_messages WHERE runId = ? AND role = 'assistant'").get(id).n;
const begun = (id) => s.db.prepare("SELECT count(*) n FROM swarm_events WHERE runId = ? AND type = 'run.started'").get(id).n;
const over = (id, ms = 90_000) => s.until(`the end of ${id}`, () => !['queued', 'running'].includes(run(id).status) && run(id), ms);
const working = (id) => s.until('the work', () => run(id).status === 'running' && run(id).partial.length > 20, 30_000);
/** Done once, and both tables say so. */
function once(id, { attempts } = {}) {
  assert.equal(run(id).status, 'done', run(id).error); assert.equal(answers(id), 1, 'one answer'); assert.equal(line(id).state, 'finished');
  if (attempts) { assert.equal(begun(id), attempts, 'begun so often'); assert.equal(line(id).attempt, attempts); }
}
const turns = (log) => (log.match(/\n/g) ?? []).length;

test('A1 the same message five times, two consumers: begun once, one answer', async () => {
  await stand('same').then((x) => { s = x; });
  await s.startConsumer(); assert.equal(s.broker.consumers('agent_runs'), 2);
  const { runId } = await say(someone(), 'slow please');
  for (let i = 0; i < 5; i++) s.broker.inject('agent_runs', { runId, requestId: runId }, { redelivered: i % 2 === 1 });
  await over(runId); await sleep(800);
  for (let i = 0; i < 2; i++) s.broker.inject('agent_runs', { runId, requestId: runId }, { redelivered: true });
  await sleep(1500);
  once(runId, { attempts: 1 }); assert.equal(s.broker.depth('agent_runs') + s.broker.held('agent_runs'), 0);
});
test('C2 C3 a consumer ends by force in the middle: somebody else brings it to its end, once', async () => {
  s = await stand('force');
  const { runId } = await say(someone(), 'slow please');
  await working(runId); await s.kill(s.consumer); const from = Date.now();
  await s.startConsumer(); await over(runId);
  const took = Math.round((Date.now() - from) / 1000); console.log(`   taken up and answered ${took} s after the end by force`);
  once(runId, { attempts: 2 });
  assert.ok(took < 60, `${took} s`);
});
test('C5 it ends after the work and before the confirmation: the message comes again and does nothing', async () => {
  s = await stand('unconfirmed');
  const gone = s.broker.once('ack', () => true, 'before'), { runId } = await say(someone(), 'hello');
  await over(runId); await s.until('the loss', gone); await sleep(6000);
  once(runId, { attempts: 1 }); assert.equal(s.broker.depth('agent_runs') + s.broker.held('agent_runs'), 0);
});
test('D2 D3 the line breaks while it is at work: the work goes on, once', async () => {
  s = await stand('line');
  const { runId } = await say(someone(), 'slow please');
  await working(runId); s.broker.breakLines();
  await over(runId); await sleep(4000); once(runId, { attempts: 1 });
});
test('D2 the broker goes away for a while in the middle of everything', async () => {
  s = await stand('broker');
  const one = await say(someone(), 'slow please'); await working(one.runId);
  const back = await s.broker.away(), two = await say(someone(), 'hello');
  await sleep(3000); await back();
  await over(one.runId); await over(two.runId); await sleep(3000);
  once(one.runId, { attempts: 1 }); once(two.runId);
});
for (const [op, name] of [['assertQueue', 'agent_runs'], ['assertExchange', 'agent_runs.dlx'], ['prefetch'], ['consume', 'keep_alive'], ['consume', 'agent_runs']]) {
  test(`D7 the line breaks at ${op} ${name ?? ''} while the consumer sets up: one set of consumers`, async () => {
    s = await stand('setup', { api: false });
    const done = s.broker.once(op, (m) => !name || m.name === name, 'drop'), lines = s.broker.lines();
    s.broker.breakLines();
    await s.until('the break', done, 40_000); await sleep(9000);
    assert.equal(s.broker.consumers('agent_runs'), 1); assert.equal(s.broker.consumers('keep_alive'), 1); assert.ok(s.broker.lines() <= lines, `${s.broker.lines()} lines`);
  });
}
test('T3 only its channel closes, or its queue is taken away: it listens again by itself', async () => {
  s = await stand('deaf', { api: false }); const lines = s.broker.lines();
  for (const how of ['queue', 'channel']) {
    if (how === 'queue') s.broker.deleteQueue('agent_runs');
    else { s.broker.inject('agent_runs', { runId: 'gone' }); for (const q of s.broker.queues.values()) for (const c of q.consumers) c.ch.unacked.clear(); s.broker.inject('agent_runs', { runId: 'gone' }); }
    await sleep(500);
    await s.until('it listens again', () => s.broker.consumers('agent_runs') === 1 && s.broker.consumers('keep_alive') === 1, 45_000);
    assert.ok(s.broker.lines() <= lines, `${s.broker.lines()} lines, the one before is still open`);
  }
});
test('a broker that takes the call and says nothing: it is given up, and called again', async () => {
  const held = [], door = net.createServer((c) => { c.on('error', () => {}); held.push(c); }); await new Promise((r) => { door.listen(0, '127.0.0.1', r); });
  s = await stand('silent', { api: false, consumer: false, env: { CHECK_REAL_BROKER: '1', RABBITMQ_URL: `amqp://127.0.0.1:${door.address().port}` } });       // the real amqplib, because its waiting is what this is about
  try { const c = s.start('consumers/index.js'); await s.until('both lines are given up', () => /no line to the broker/.test(c.log) && /RabbitMQ connect failed/.test(c.log), 40_000); const n = held.length; await s.until('another call', () => held.length > n, 40_000); } finally { for (const c of held) c.destroy(); door.close(); }
});
test('L1 messages nobody understands are laid aside once, and the next one is worked on', async () => {
  s = await stand('strange'); const from = s.consumer.log.length;
  const strange = ['null', '7', '"x"', '[]', 'true', 'not json', '', '{}', '{"runId":null}', '{"runId":{"a":1}}', '{"runId":[1]}', '{"runId":"run_gone"}', `{"runId":"${'x'.repeat(200_000)}"}`, '{"__proto__":{"runId":"x"}}'];
  for (const q of ['agent_runs', 'keep_alive']) for (const body of strange) s.broker.inject(q, body);
  s.broker.inject('keep_alive', '{"requestId":{"a":1}}');
  const { runId } = await say(someone(), 'hello'); await over(runId, 30_000); once(runId);
  await sleep(5000);
  for (const q of ['agent_runs', 'keep_alive']) assert.equal(s.broker.depth(q) + s.broker.held(q), 0, `${q} is empty`);
  const log = s.consumer.log.slice(from); assert.ok(turns(log) < 150, `${turns(log)} lines of log`); assert.ok(log.length < 100_000, `${log.length} bytes of log`);
  assert.equal(s.consumer.exitCode, null, 'it is still the same program');
});
test('H2 I2 the database refuses for a while: no circle, and with room again it goes on by itself', async () => {
  s = await stand('full'); const checks = (id) => s.db.prepare('SELECT count(*) n FROM keep_alive_history WHERE requestId = ?').get(id).n;
  s.broker.inject('keep_alive', { requestId: 'k0', reason: 'manual' }); await s.until('the first check', () => checks('k0') === 1);      // it makes the table
  for (const [name, on] of [['a', 'UPDATE ON swarm_runs'], ['b', "UPDATE ON messages WHEN OLD.queue = 'keepalive'"], ['c', 'INSERT ON keep_alive_history']]) s.db.exec(`CREATE TRIGGER full_${name} BEFORE ${on.replace(/ WHEN.*/, '')} ${on.match(/WHEN.*/)?.[0] ?? ''} BEGIN SELECT RAISE(ABORT, 'database or disk is full'); END`);
  const { runId } = await say(someone(), 'hello'); s.broker.inject('keep_alive', { requestId: 'k1', reason: 'manual' });
  await sleep(1500); const from = s.consumer.log.length, at = Date.now();
  await sleep(10_000);
  const n = turns(s.consumer.log.slice(from)); console.log(`   ${n} lines of log in ${Math.round((Date.now() - at) / 1000)} s`);
  assert.equal(s.broker.depth('keep_alive_failed_queue'), 0, 'it is not given up after a few seconds');
  assert.ok(n < 60, `${n} lines of log in 10 s`); assert.notEqual(run(runId).status, 'done');
  for (const name of ['a', 'b', 'c']) s.db.exec(`DROP TRIGGER full_${name}`);
  await over(runId, 120_000); once(runId);
  await s.until('the check', () => checks('k1') === 1, 120_000);
}, { timeout: 300_000 });
test('what goes wrong each time is laid aside with its reason after eight tries, and the next one is worked on', async () => {
  s = await stand('aside', { env: { CONSUMER_PAUSE_MS: '20' } }); const checks = (id) => s.db.prepare('SELECT count(*) n FROM keep_alive_history WHERE requestId = ?').get(id).n;
  s.broker.inject('keep_alive', { requestId: 'k0' }); await s.until('the first check', () => checks('k0') === 1);
  s.db.exec("CREATE TRIGGER one BEFORE INSERT ON keep_alive_history WHEN NEW.requestId = 'k1' BEGIN SELECT RAISE(ABORT, 'not this one'); END");
  s.broker.inject('keep_alive', { requestId: 'k1' }); s.broker.inject('keep_alive', { requestId: 'k2' });
  await s.until('the next one', () => checks('k2') === 1, 30_000);
  const laid = s.broker.queues.get('keep_alive_failed_queue').messages; assert.equal(laid.length, 1); assert.match(JSON.stringify(laid[0]), /not this one/); assert.equal(s.consumer.log.match(/try \d went wrong/g).length, 7);
});
test('V3 F1 five restarts in order in the middle of one answer: it comes, and is not given up', async () => {
  s = await stand('order', { env: { CARE_WAIT_MS: '300' } });
  const { runId } = await say(someone(), 'slow please');
  for (let i = 0; i < 5; i++) { await working(runId); await s.stop(s.consumer); assert.notEqual(run(runId).status, 'failed', run(runId).error); await s.startConsumer(); }
  await over(runId, 120_000); once(runId);
}, { timeout: 300_000 });
test('C8 ended by force again and again: it comes to an end and says so', async () => {
  s = await stand('poison');
  const { runId } = await say(someone(), 'slow please');
  const open = () => ['queued', 'running'].includes(run(runId).status);
  for (let n = 1; n < 6 && open(); n++) {
    await s.until(`the ${n}. begin`, () => !open() || (run(runId).attempt === n && run(runId).partial.length > 20), 90_000);
    if (open()) { await s.kill(s.consumer); await s.startConsumer(); }
  }
  await over(runId, 90_000); assert.equal(run(runId).status, 'failed'); assert.equal(line(runId).state, 'failed'); assert.equal(answers(runId), 0); assert.ok(run(runId).error.length > 10);
}, { timeout: 400_000 });
test('E1 E2 no consumer there: the API does it, and one that comes meanwhile does not do it again', async () => {
  s = await stand('inline', { consumer: false }); const { runId } = await say(someone(), 'slow please');
  await working(runId); await s.startConsumer(); s.broker.inject('agent_runs', { runId, requestId: runId }, { redelivered: true });
  await over(runId); await sleep(1500); once(runId, { attempts: 1 });
});
test('B6 the one at work was only slow: what it gives back or writes late changes nothing for the next', async () => {
  s = await stand('slow'); const { runId } = await say(someone(), 'slow please'); await working(runId);
  // the first one is silent, for the others its time is over
  s.db.prepare('UPDATE swarm_runs SET heartbeatAt = 0 WHERE runId = ?').run(runId);
  await over(runId); await sleep(2000);
  assert.equal(answers(runId), 1); assert.equal(run(runId).status, 'done'); assert.equal(line(runId).state, 'finished');
});
