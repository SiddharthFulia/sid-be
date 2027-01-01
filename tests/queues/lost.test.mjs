// Nothing is lost on the way to the PC, and nobody sends without end (services/queues/README.md).
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { person, sleep, stand } from './stand.mjs';

let s, people = 0;
afterEach(() => s?.close());
// The looks come every half second here instead of every 15, and an empty queue is believed after seconds.
const QUICK = { ORDERS_AGAIN_MS: '500', QUEUE_LOST_MS: '3000', QUEUE_LOOK_MS: '1000' };
const open = async (name, more) => { s = await stand(name, { consumer: false, env: QUICK, ...more }); await s.until('the queues', () => s.broker.queues.has('ml_queue')); };
const mesh = async () => { people += 1; const r = await s.call('POST', '/api/mesh/generate', { prompt: 'a boat', model: 'shap-e' }, { 'x-real-ip': `203.0.113.${people}`, 'x-client-key': person(people) }); assert.equal(r.code, 200, r.text); return r.data.jobId; };
const sent = (id) => s.broker.sent('mesh_queue').filter((m) => m.jobId === id).length;
const waits = (id) => s.broker.waiting('mesh_queue').filter((m) => m.jobId === id).length;
const line = (id) => s.db.prepare('SELECT * FROM messages WHERE key = ?').get(String(id));

test('D1 D4 C11 ordered while the broker is away, and the server ends by force before it is back', async () => {
  await open('away');
  const back = await s.broker.away(), ids = [await mesh(), await mesh(), await mesh()];
  await s.kill(s.api); await back(); await s.startApi();
  for (const id of ids) await s.until('the message', () => waits(id) === 1, 40_000);
  await sleep(2500);
  for (const id of ids) assert.equal(sent(id), 1, 'once');
});
test('D5 the broker had it and its answer is lost: at the PC it is still one job', async () => {
  await open('lost');
  const gone = s.broker.once('send', (m) => m.name === 'mesh_queue', 'drop'), id = await mesh();
  await s.until('the loss', gone); await s.until('sent again', () => waits(id) >= 2, 40_000);
  const ask = (worker) => s.pc('POST', '/claim', { queue: 'mesh_queue', jobId: id, worker });
  const a = await ask('w1'); await s.pc('POST', '/mesh-complete', { jobId: id, glbUrl: 'https://x.test/1.glb', attempt: a.data.attempt });
  assert.equal((await ask('w1')).data.claim, 'drop');
});
test('the broker never says that it has it, and its line breaks: the owner sees the order, and the version before this one finds it', async () => {
  await open('unsaid', { env: { ...QUICK, ORDERS_AGAIN_MS: '8000' } });
  const held = s.broker.once('send', (m) => m.name === 'mesh_queue', 'swallow'), id = await mesh(), kept = () => s.db.prepare("SELECT count(*) n FROM open_work WHERE kind = 'order' AND ref = ?").get(`mesh:${id}`).n;
  await s.until('the broker took it', held); s.broker.empty(); const back = await s.broker.away();
  await s.until('its line', () => kept() === 1, 5000);
  await back(); await s.until('it is sent again', () => waits(id) === 1, 40_000); await s.until('the line is gone', () => kept() === 0, 5000);
});
test('a program that does not claim holds a message while it waits for the card: one more comes at most, with the same bytes, by which it knows that it did this already', async () => {
  await open('held'); const id = await mesh(); await s.until('sent', () => waits(id) === 1);
  s.broker.queues.get('mesh_queue').messages.shift();
  await s.until('sent again', () => waits(id) === 1, 60_000); await sleep(12_000);
  const all = s.broker.seen.filter((m) => m.name === 'mesh_queue').map((m) => m.content); assert.equal(all.length, 2); assert.equal(new Set(all).size, 1);
  assert.equal((await s.pc('POST', '/mesh-complete', { jobId: id, glbUrl: 'https://x.test/1.glb' })).code, 200); assert.equal(line(id).state, 'finished');
}, { timeout: 120_000 });
test('D6 the broker comes back empty: what is queued in the database is sent again', async () => {
  await open('empty');
  const ids = [await mesh(), await mesh()];
  for (const id of ids) await s.until('sent', () => waits(id) === 1);
  await sleep(1000);
  s.broker.empty();
  for (const id of ids) await s.until('sent again', () => waits(id) >= 1, 240_000);
  await sleep(8000);
  for (const id of ids) assert.equal(waits(id), 1, 'not more and more of them while they wait');
}, { timeout: 400_000 });
test('T7 ordered while the API sets up its queues on an empty broker', async () => {
  await open('early');
  s.broker.queues.clear();
  const back = await s.broker.away();
  let order = null;
  s.broker.on('assertQueue', (m) => { if (m.name === 'video_fast_queue' && !order) { order = mesh(); for (const end = Date.now() + 300; Date.now() < end;); } return null; });
  await back();
  await s.until('an order', () => order, 60_000);
  const id = await order;
  await s.until('the message', () => waits(id) >= 1, 60_000);
});
test('a video goes to the queue of its own program, once, and nobody sends it again while it waits', async () => {
  await open('video');
  for (const [provider, queue, other] of [['local', 'video_quality_queue', 'video_fast_queue'], ['optimized', 'video_fast_queue', 'video_quality_queue']]) {
    people += 1;
    const r = await s.call('POST', '/api/ai-video/generate', { prompt: 'a small boat on a lake', provider, duration: 4, silentWake: true }, { 'x-real-ip': `203.0.113.${people}`, 'x-client-key': person(people) }); assert.equal(r.code, 200, r.text);
    const at = (q) => s.broker.sent(q).filter((m) => m.jobId === r.data.jobId).length;
    await s.until(`${provider} in ${queue}`, () => at(queue) === 1, 6000);
    await sleep(2500); assert.equal(at(queue), 1); assert.equal(at(other), 0, `${provider} went to ${other}`);
  }
});
test('C2 whoever had it is gone without a word: after its time the message comes again', async () => {
  await open('gone');
  const id = await mesh(); await s.until('sent', () => waits(id) === 1); s.broker.empty();
  assert.equal((await s.pc('POST', '/claim', { queue: 'mesh_queue', jobId: id, worker: 'w1' })).data.claim, 'taken');
  await sleep(2500); assert.equal(line(id).state, 'processing', 'as long as it is believed nobody gets it');
  s.db.prepare('UPDATE messages SET until = ? WHERE key = ?').run(Date.now() - 1, id);
  await s.until('sent again', () => waits(id) >= 1, 40_000);
  assert.equal((await s.pc('POST', '/claim', { queue: 'mesh_queue', jobId: id, worker: 'w2' })).data.attempt, 2);
});
test('C8 a job nobody survives comes to an end, and says so in plain words', async () => {
  await open('end');
  const id = await mesh(); let n = 0;
  for (; n < 12; n++) {
    const r = await s.pc('POST', '/claim', { queue: 'mesh_queue', jobId: id, worker: `w${n}` });
    if (r.data.claim !== 'taken') { assert.equal(r.data.why, 'failed'); break; }
    s.db.prepare('UPDATE messages SET until = ? WHERE key = ?').run(Date.now() - 1, id);
    await s.until('the next look', () => line(id).state !== 'processing', 40_000);
  }
  assert.ok(n >= 2 && n < 10, `after ${n} attempts`);
  const j = s.db.prepare('SELECT status, error FROM mesh_jobs WHERE jobId = ?').get(id);
  assert.equal(j.status, 'failed'); assert.ok(j.error?.length > 10 && !/SQLITE|undefined|null/.test(j.error), j.error);
}, { timeout: 300_000 });
