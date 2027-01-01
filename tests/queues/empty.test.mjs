// The owner empties a whole line while a lot is going on, with the stand-in or a real broker. At the end every order is counted:
// it is at work, it waits and has its message, or it is out and nobody ever begins it. The search for lost messages comes after
// two minutes, and all of it is over before that, so it repairs nothing unseen.
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { afterEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { TOKEN, VERSION, person, sleep, stand, vault } from './stand.mjs';

const REAL = !!process.env.RABBITMQ_REAL, amqp = REAL && !process.env.CHECK_CLIENT ? createRequire(path.join(VERSION, 'package.json'))('amqplib') : await import('./client.mjs');
let s, people = 0, pc = null;
afterEach(async () => { if (pc) await s.kill(pc); pc = null; await s?.close(); s = null; });
const book = () => path.join(s.home, 'pc.jsonl');
const startPc = (lanes) => { pc = spawn(process.execPath, [fileURLToPath(new URL('./pc.mjs', import.meta.url))], { env: { ...s.all, PC_NAME: 'pc.one', PC_LANES: lanes, PC_BASE: s.base, PC_TOKEN: TOKEN, PC_BROKER: s.broker.url, PC_BOOK: book() }, stdio: 'ignore', windowsHide: true }); };
const done = () => { try { return fs.readFileSync(book(), 'utf8').trim().split('\n').map((l) => JSON.parse(l)); } catch { return []; } };
const head = () => { people += 1; return { 'x-real-ip': `203.0.${100 + Math.floor(people / 250)}.${(people % 250) + 1}`, 'x-client-key': person(people) }; };
async function order(url, body) { const r = await s.call('POST', url, body, head()); assert.equal(r.code, 200, r.text); return r.data.jobId ?? r.data.imageId; }
const picture = () => order('/api/image-enhance', { type: 't2i', workflow: 'sdxl-t2i', engine: 'atelier', prompt: 'a boat' }), song = () => order('/api/audio', { kind: 'music', prompt: 'a song', duration: 5 });
const empty = (queue) => s.call('POST', `/api/admin/queues/lines/${queue}/empty`, {}, vault());
const rows = (queue) => new Map(s.db.prepare('SELECT * FROM messages WHERE queue = ?').all(queue).map((m) => [m.key, m]));
const count = (list) => list.reduce((n, x) => ({ ...n, [x]: (n[x] ?? 0) + 1 }), {});

test('two hundred wait, two are at work and more come in: every order is counted', async () => {
  s = await stand('whole', { consumer: false }); await s.until('the queues', () => s.broker.queues.has('image_enhance_queue'));
  // Two at work, as a program of the PC has them: claimed, and the message not confirmed yet.
  const line = await (amqp.connect ?? amqp.default.connect)(s.broker.url), ch = await line.createChannel(), busy = []; let broke = null; ch.on('error', (err) => { broke = err; }); line.on('error', (err) => { broke = err; });
  for (let i = 0; i < 2; i++) {
    const id = await picture(), m = await s.until('its message', () => ch.get('image_enhance_queue')); assert.equal(JSON.parse(m.content).imageId, id);
    const c = await s.pc('POST', '/claim', { queue: 'image_enhance_queue', jobId: id, worker: 'pc.busy' }); assert.equal(c.data.claim, 'taken', c.text); busy.push({ id, m, attempt: c.data.attempt });
  }
  const old = []; for (let i = 0; i < 20; i++) old.push(...await Promise.all(Array.from({ length: 10 }, picture)));
  await s.until('the broker has them all', () => s.broker.depth('image_enhance_queue') === 200);
  for (let i = 0; i < 3; i++) s.broker.inject('image_enhance_queue', { imageId: `from-before-there-were-rows-${i}` });

  // Orders come closely from before the press until after its answer, several at a time and ninety at most.
  const fresh = []; let on = true, asked = 0;
  const flow = Array.from({ length: REAL ? 16 : 4 }, async () => { while (on && asked < 90) { asked += 1; fresh.push(await picture()); await sleep(5); } });
  await s.until('some are new', () => fresh.length >= 8);
  if (!REAL) s.broker.once('purgeQueue', () => true, 'later');       // a real one is quick, and can't be told to wait
  const pressed = Date.now(), r = await empty('image'), answered = Date.now(), then = fresh.length;
  await s.until('some come after it', () => fresh.length >= then + 8 || asked >= 90); on = false; await Promise.all(flow);
  assert.equal(r.code, 200, r.text);

  const ids = [...busy.map((b) => b.id), ...old, ...fresh]; await s.until('the broker has the rest', () => [...rows('image').values()].every((m) => m.due === null));
  const all = rows('image'), state = (id) => all.get(id)?.state, there = s.broker.waiting('image_enhance_queue').map((m) => m.imageId), waits = ids.filter((id) => state(id) === 'queued'), out = ids.filter((id) => state(id) === 'stopped');
  const took = Math.max(...out.map((id) => all.get(id).finished_at)), between = waits.filter((id) => all.get(id).queued_at >= took && all.get(id).queued_at <= answered).length;
  console.log(`   ${ids.length} orders: ${JSON.stringify(count(ids.map(state)))}. The press took ${answered - pressed} ms and says ${JSON.stringify({ ...r.data, line: undefined })}. ${between} came between the two steps, ${there.length} messages are there`);
  assert.equal(all.size, ids.length); assert.deepEqual(Object.keys(count(ids.map(state))).sort(), ['processing', 'queued', 'stopped']);
  assert.deepEqual(ids.filter((id) => state(id) === 'processing'), busy.map((b) => b.id), 'what is at work goes on');
  assert.ok(old.every((id) => state(id) === 'stopped')); assert.equal(r.data.out, out.length); assert.equal(r.data.left, 0); assert.ok(r.data.removed >= 200, `only ${r.data.removed} messages were thrown away, so this proves little`);
  assert.deepEqual(waits.filter((id) => !there.includes(id)), [], 'these wait and have no message'); assert.ok(waits.length >= 8);
  assert.ok(!there.some((id) => /^from-before/.test(id)), 'an old message without a row goes');
  assert.ok(between > 0, 'nothing came between the two steps, so this proves little');

  // The PC comes back: it makes each one that waits once, and begins none that is out. The two at work end as always.
  startPc('image'); await s.until('all of them made', () => { const now = rows('image'); return waits.every((id) => now.get(id).state === 'finished'); }, 90_000);
  for (const { id, m, attempt } of busy) { assert.notEqual((await s.pc('POST', '/image-complete', { imageId: id, outputUrl: `https://x.test/${id}`, attempt })).data.taken, false); ch.ack(m); }
  await sleep(1500); const lines = done(), worked = count(lines.filter((l) => l.what === 'worked').map((l) => l.id)), begun = new Set(lines.filter((l) => l.what === 'begun').map((l) => l.id));
  assert.deepEqual(waits.filter((id) => worked[id] !== 1), []); assert.deepEqual([...begun].filter((id) => !waits.includes(id)), [], 'nobody begins what is out, or at work with somebody else');
  const job = s.db.prepare('SELECT status FROM enhanced_images WHERE imageId = ?').pluck(), last = rows('image');
  for (const id of ids) assert.deepEqual([last.get(id).state, job.get(id)], out.includes(id) ? ['stopped', 'failed'] : ['finished', 'completed'], id);
  assert.equal(broke, null, `${broke}`); assert.equal(s.broker.depth('image_enhance_queue') + s.broker.held('image_enhance_queue'), 0);
  assert.ok(Date.now() - pressed < 110_000, 'the search for lost messages may have helped'); await line.close();
}, { timeout: 300_000 });

test('emptied six times while ninety orders come in and the PC works on: each is out and never begun, or made once', async () => {
  s = await stand('works-on', { consumer: false }); await s.until('the queues', () => s.broker.queues.has('audio_queue')); startPc('audio');
  const pressed = [], began = Date.now(), presses = (async () => { for (let i = 0; i < 6; i++) { await sleep(1300); if (i % 2 && !REAL) s.broker.once('purgeQueue', () => true, 'later'); pressed.push(await empty('audio')); } })();
  const ids = await Promise.all(Array.from({ length: 90 }, (_, i) => sleep(i * 100).then(song))); await presses; assert.deepEqual(pressed.map((r) => r.code), Array(6).fill(200));
  await s.until('nothing is open any more', () => [...rows('audio').values()].every((m) => !['queued', 'processing'].includes(m.state)), 90_000); await sleep(500);
  const all = rows('audio'), lines = done(), job = s.db.prepare('SELECT status FROM audio_jobs WHERE jobId = ?').pluck(), times = (id, what) => lines.filter((l) => l.id === id && l.what === what).length;
  const is = ids.map((id) => { const now = `${all.get(id)?.state} ${job.get(id)}`, n = times(id, 'begun'), w = times(id, 'worked'); return now === 'stopped failed' && n === 0 ? 'out' : now === 'finished completed' && n === 1 && w === 1 ? 'made' : `${now}, begun ${n}, worked ${w}`; });
  console.log(`   ${JSON.stringify(count(is))}, taken out ${pressed.map((r) => r.data.out)}, thrown away ${pressed.map((r) => r.data.removed)}`);
  assert.deepEqual(is.filter((x) => !['out', 'made'].includes(x)), []); assert.equal(pressed.reduce((n, r) => n + r.data.out, 0), count(is).out); assert.ok(count(is).out >= 10 && count(is).made >= 10);
  assert.ok(Date.now() - began < 110_000, 'the search for lost messages may have helped');
}, { timeout: 200_000 });
