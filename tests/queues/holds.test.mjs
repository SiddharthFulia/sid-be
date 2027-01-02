// What a program of the PC says it holds (services/queues/programs.js), beside gone.test.mjs: the message that is still at the
// broker, a claim that is asked again, what counts as a word, and a list that can't be read.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, test } from 'node:test';
import * as amqp from './client.mjs';
import { person, sleep, stand } from './stand.mjs';

const SILENT = 9000, LOOK = 500, QUEUE = 'mesh_queue';
let s, people = 0, signs = []; afterEach(async () => { signs.forEach(clearInterval); signs = []; await s?.close(); s = null; });
const begin = async () => { s = await stand('programs', { consumer: false, env: { QUEUE_LOOK_MS: String(LOOK), QUEUE_SILENT_MS: String(SILENT) } }); await s.until('the queue', () => s.broker.queues.has(QUEUE)); };
const order = async () => { people += 1; const r = await s.call('POST', '/api/mesh/generate', { prompt: 'a boat', model: 'shap-e' }, { 'x-client-key': person(people), 'x-real-ip': `203.0.113.${people}` }); assert.equal(r.code, 200, r.text); const id = r.data.jobId; await s.until('the broker has it', () => row(id).due === null); return id; };
const row = (id) => s.db.prepare('SELECT state, worker, attempt, due FROM messages WHERE key = ?').get(id);
const claim = async (jobId, worker = 'pc.a') => (await s.pc('POST', '/claim', { queue: QUEUE, jobId, worker })).data;
const sign = async (worker, ids, after, queue = 'mesh') => (await s.pc('POST', '/register', { role: 'local', workerId: 'the PC', worker, ...(ids && { holds: ids.map((jobId) => ({ queue, jobId })), after }) })).data;
/** So many signs, each after the answer to the one before, and then time for the look. */
const many = async (worker, ids, n = 4) => { let after = 0; for (let i = 0; i < n; i++) after = (await sign(worker, ids, after)).now; await sleep(LOOK * 4); return after; };
const every = (fn, ms = 700) => { let busy = false; signs.push(setInterval(async () => { if (busy) return; busy = true; try { await fn(); } catch { /* the server ends */ } busy = false; }, ms)); };
const stays = (id, attempt = 1) => assert.deepEqual([row(id).state, row(id).worker, row(id).attempt], ['processing', 'pc.a', attempt]);

test('its message still lies at the broker: it is left alone, and its program goes on with the same attempt', async () => {
  await begin(); const id = await order(), first = await claim(id); assert.equal(first.claim, 'taken'); assert.equal(s.broker.depth(QUEUE), 1, 'nobody has confirmed it');
  await many('pc.a', []); stays(id);
  const again = await claim(id); assert.deepEqual([again.claim, again.attempt], ['yours', first.attempt]); stays(id);
  await sign('pc.a', [id], 0); s.broker.empty(); await many('pc.a', []); assert.equal(row(id).state, 'queued', 'and without it the order goes back');
}, { timeout: 90_000 });
test('a claim that is asked again: a list that was written before its answer counts no more', async () => {
  await begin(); const id = await order(); await claim(id); s.broker.empty();
  const { now } = await sign('pc.a', [], (await sign('pc.a', [], 0)).now); assert.equal((await claim(id)).claim, 'yours');
  await sign('pc.a', [], now); await sleep(LOOK * 4); stays(id);
  await many('pc.a', []); assert.equal(row(id).state, 'queued', 'two that were written after it do');
}, { timeout: 90_000 });
test('a list that was written before the claim is not the first of two', async () => {
  await begin(); const id = await order(), { now } = await sign('pc.a', [], 0); await claim(id); s.broker.empty();
  const one = await sign('pc.a', [], now), two = await sign('pc.a', [], one.now); await sleep(LOOK * 4); stays(id);
  await sign('pc.a', [], two.now); await s.until('two that were written after it', () => row(id).state === 'queued', 5000);
}, { timeout: 90_000 });
test('progress of its order is a word too, while others are heard', async () => {
  await begin(); await sign('pc.a'); const id = await order(), { attempt } = await claim(id); s.broker.empty(); every(() => sign('pc.b', [], 0));
  every(() => s.pc('POST', '/mesh-progress', { jobId: id, attempt, message: 'on' }), 2500); await sleep(SILENT * 1.6); stays(id); assert.equal(s.broker.depth(QUEUE), 0, 'and it never went back in between');
}, { timeout: 90_000 });
test('only its own program can say that an order is not there, not one whose name looks the same', async () => {
  await begin(); const id = await order(); await claim(id); s.broker.empty(); await sign('pc.a', [id], 0);
  await many('pc.b', []); await many('PC.A', []); await many('pc.a.2', []); stays(id);
}, { timeout: 90_000 });
test('a claim is a word too: its program is not silent', async () => {
  await begin(); await sign('pc.a'); const id = await order(), other = await order(); await claim(id); s.broker.empty(); every(() => sign('pc.b', [], 0));
  every(() => claim(other), 2500); await sleep(SILENT * 1.6); stays(id);
}, { timeout: 90_000 });
test('a question for the next video alone is a word too', async () => {
  await begin(); await sign('pc.a'); const id = await order(); await claim(id); s.broker.empty(); every(() => sign('pc.b', [], 0));
  every(() => s.pc('GET', '/next-job?role=local&workerId=PC&worker=pc.a&has='), 2500); await sleep(SILENT * 1.6); stays(id);
}, { timeout: 90_000 });
test('a list that can not be read takes nothing away and says so; an order nobody knows is only one more', async () => {
  await begin(); const id = await order(); await claim(id); s.broker.empty();
  for (const holds of [[{ queue: 'yt', jobId: 'x' }], [{ jobId: 'x' }], [{ queue: 'mesh' }], [null], ['x'], 'x', {}, [{ queue: 'constructor', jobId: 'x' }], [{ queue: 'mesh', jobId: { a: 1 } }]]) {
    for (let i = 0, after = 0; i < 3; i++) { const r = await s.pc('POST', '/register', { role: 'local', workerId: 'the PC', worker: 'pc.a', holds, after }); assert.equal(r.code, 200, r.text); assert.equal(r.data.holds, null, JSON.stringify(holds)); after = r.data.now; }
  }
  for (const after of [undefined, null, 'x']) assert.equal((await sign('pc.a', [], after)).holds, null, 'without the last answer it is no list');
  await sleep(LOOK * 4); stays(id);
  assert.equal((await sign('pc.a', [id, 'made-up', 7], 0)).holds, 3); await many('pc.a', [id, 'made-up']); stays(id);
  for (const worker of ['a b', 7, {}, '']) { const r = await s.pc('POST', '/register', { role: 'local', workerId: 'the PC', worker, holds: [], after: 0 }); assert.equal(r.code, 200); assert.equal(r.data.now, undefined); }
  assert.equal((await s.call('POST', '/api/gpu-worker/register', { role: 'local', workerId: 'the PC', worker: 'pc.a', holds: [], after: 0 }, { authorization: 'Bearer wrong' })).code, 401);
}, { timeout: 90_000 });
test('live video says what it holds, and nobody takes that for the program that makes videos', async () => {
  await begin();
  for (const worker of ['pc.live', 'pc.live-2']) {          // the second window of the same program
    const r = await s.pc('POST', '/register', { role: 'local', workerId: 'the PC', worker, holds: [{ queue: 'live', jobId: 'made-up' }], after: 0 });
    assert.equal(r.code, 200); assert.equal(r.data.holds, 1); assert.ok(r.data.now);
  }
  const read = (f) => { try { return fs.readFileSync(path.join(s.home, 'data', f), 'utf8'); } catch { return '{}'; } };
  assert.ok(!read('gpu-worker-status.json').includes('the PC')); assert.ok(!/pictures|sound|downloads/.test(read('pc-signs.json')), read('pc-signs.json'));
  await sign('pc.pictures-2', [], 0); assert.ok(read('gpu-worker-status.json').includes('the PC'), 'the others are seen as before'); assert.match(read('pc-signs.json'), /pictures/);
}, { timeout: 60_000 });
