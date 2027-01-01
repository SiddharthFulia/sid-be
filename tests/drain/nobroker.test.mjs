// A restart while the broker is away. The consumer runs then, and asks for a line to it again and again. The log of the
// restart must not wait for that, and it must not say more than is true about messages that lie in a broker nobody reaches.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { idOf } from '../../services/care/work/atwork.js';
import { job, sleep, startSmall } from './small.mjs';

const CONSUMER = 'sid-be-consumer', LIST = `affected-${CONSUMER}.json`, QUEUES = ['agent_runs', 'keep_alive'];
let S;
before(async () => {
  S = await startSmall({ port: 4175, env: { CARE_FORGOTTEN_MS: '500' } });
  await S.start(); await S.start(CONSUMER);
  await S.until('the consumer', () => S.broker.consumers('agent_runs') === 1);
});
after(() => S?.close());

const run = (runId) => S.db.prepare('SELECT * FROM swarm_runs WHERE runId = ?').get(runId);
const say = async (text) => { const r = await S.call('POST', '/swarm/messages', { text }, { headers: { 'x-workspace-key': randomBytes(24).toString('base64url') } }); assert.equal(r.http, 202, JSON.stringify(r)); return r.data.run?.runId ?? r.data.runId; };
const states = (name, id) => S.log(name).filter((l) => l.step === 'item' && l.id === id).map((l) => l.state);
const settled = (name) => S.log(name).find((l) => l.step === 'settled');
const listeners = () => QUEUES.map((q) => S.broker.consumers(q));
const card = () => S.care(`process-${CONSUMER}.json`);
/** Sends the broker away. What lies in it stays. Gives back how it returns, and it returns at the end of the test in any case. */
async function away(t) {
  let back = await S.broker.away();
  const once = async () => { const come = back; back = null; await come?.(); };
  t.after(once);
  return once;
}

test('nothing was at work: the log is closed at once, and a second restart without a broker is as orderly', async (t) => {
  const back = await away(t), name = `empty-${job()}`, next = `next-${job()}`;
  await S.kill(CONSUMER);
  S.writeCare(LIST, { job: name, mode: 'normal', at: new Date().toISOString(), items: [] });
  await S.start(CONSUMER);
  await S.until('the log is closed', () => settled(name)?.left === 0 && !S.care(LIST), 5000);

  // Announced, and nobody comes: it rests, and goes on by itself.
  S.drain(next, 1500, [CONSUMER]);
  await S.until('it has heard the notice', () => card().ending && card().left === 0);
  await S.until('it goes on', () => !card().ending);
  assert.equal(settled(next)?.left, 0);
  assert.doesNotMatch(S.logs[CONSUMER], /subscribe failed/);

  // The broker comes back while the next one rests: nobody listens until it goes on, and then each queue has one.
  S.drain(`third-${job()}`, 8000, [CONSUMER]);
  await S.until('it rests', () => card().ending);
  const was = S.logs[CONSUMER].split('connected —').length;
  await back();
  await S.until('the line stands', () => S.logs[CONSUMER].split('connected —').length > was, 30_000);
  if (card().ending) assert.deepEqual(listeners(), [0, 0]);
  await S.until('it goes on', () => !card().ending);
  await S.until('it listens', () => listeners().every((n) => n > 0));
  await sleep(500);
  assert.deepEqual(listeners(), [1, 1]);
});

test('what was given back stays so until the broker is there again, then it is picked up and done', async (t) => {
  const name = `given-${job()}`, id = await say('slow please');
  await S.until('writing', () => run(id).status === 'running');
  const [chat] = await S.affected({ job: name, mode: 'force', names: [CONSUMER] }), check = idOf('check', 'made-up'), lost = idOf('check', 'given-up');
  // A check of the queue was cut off as well. Its message lies in the queue, like the one of the answer.
  const list = S.care(LIST);
  S.writeCare(LIST, { ...list, items: [...list.items, { id: check, kind: 'check', ref: 'made-up', state: null }, { id: lost, kind: 'check', ref: 'given-up', state: null }] });
  S.db.prepare("INSERT INTO messages (queue, key, state, attempt, most, open, queued_at, finished_at) VALUES ('keepalive', 'given-up', 'failed', 3, 3, 0, ?, ?)").run(Date.now(), Date.now());
  const back = await away(t);
  await S.kill(CONSUMER);
  S.broker.inject('keep_alive', JSON.stringify({ requestId: 'made-up', reason: 'manual' }));
  await S.start(CONSUMER);
  await S.until('the log hears of them', () => states(name, chat.id).length && states(name, check).length, 5000);
  await sleep(2500);
  assert.deepEqual([states(name, chat.id), states(name, check)], [['kept'], ['kept']], 'nobody says "done" of what lies in the broker');
  assert.equal(states(name, lost).at(-1), 'failed', 'and nobody waits for one that was given up');
  assert.ok(!settled(name) && S.care(LIST), 'and the log stays open for them');

  await back();
  await S.until('both are over', () => settled(name), 60_000);
  assert.equal(settled(name).left, 0);
  assert.equal(states(name, chat.id).at(-1), 'done');
  assert.equal(states(name, check).at(-1), 'done');
  assert.equal(run(id).status, 'done');
  assert.deepEqual(listeners(), [1, 1]);
});
