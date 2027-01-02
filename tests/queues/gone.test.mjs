// G: an order is at work, and whoever had it does not have it any more: the program ended and its message went to another one, or
// the broker lost it. It goes back into the line under the next attempt. While somebody really has it, nothing is taken away.
// Silence only counts while somebody else is heard, so a second program speaks in each test where nothing may happen.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import * as amqp from './client.mjs';
import { sleep, stand } from './stand.mjs';

const SILENT = 9000, QUEUE = 'image_enhance_queue';
let s, signs = []; afterEach(async () => { signs.forEach(clearInterval); signs = []; await s?.close(); s = null; });
const begin = async (env = {}) => { s = await stand('gone', { consumer: false, env: { QUEUE_LOST_MS: '4000', QUEUE_LOOK_MS: '500', QUEUE_SILENT_MS: String(SILENT), ...env } }); await s.until('the queue', () => s.broker.queues.has(QUEUE)); };
const order = async () => { const r = await s.call('POST', '/api/image-enhance', { type: 't2i', workflow: 'sdxl-t2i', engine: 'atelier', prompt: 'a boat' }, { 'x-client-key': 'g'.repeat(40) }); assert.equal(r.code, 200, r.text); await s.until('the message', () => s.broker.depth(QUEUE) === 1); return r.data.imageId; };
const row = (id) => s.db.prepare("SELECT state, worker, attempt FROM messages WHERE queue = 'image' AND key = ?").get(id);
const job = (id) => s.db.prepare('SELECT status, outputUrl, error FROM enhanced_images WHERE imageId = ?').get(id);
const done = async (id, attempt, url = `https://x.test/${attempt}`) => (await s.pc('POST', '/image-complete', { imageId: id, outputUrl: url, attempt })).data;
const progress = (id, attempt) => s.pc('POST', '/image-progress', { imageId: id, message: 'at work', logLine: 'at work', attempt });
/** The sign of life of a program, the one place that knows its fields. `has`: ids of orders; undefined: an older program without a list.
 *  `after`: the last answer to a sign that the program has read. */
const sign = async (name, has, after) => (await s.pc('POST', '/register', { role: 'local', workerId: 'the PC', worker: name, ...(has && { holds: has.map((jobId) => ({ queue: QUEUE, jobId })), after }) })).data?.now;
/** A program that goes on giving signs, one after the other. */
function alive(name, has, every = 700) { let after = 0, busy = false; const t = setInterval(async () => { if (busy) return; busy = true; try { after = await sign(name, has?.(), after) ?? after; } catch { /* the server is away */ } busy = false; }, every); signs.push(t); return () => clearInterval(t); }
async function program(name) {
  const line = await (amqp.connect ?? amqp.default.connect)(s.broker.url), ch = await line.createChannel(); line.on('error', () => {}); ch.on('error', () => {});
  return { end: () => line.close(), async take() {
    const m = await ch.get(QUEUE); if (!m) return null;
    const id = JSON.parse(m.content).imageId, c = (await s.pc('POST', '/claim', { queue: QUEUE, jobId: id, worker: name })).data;
    if (c.claim === 'drop') ch.ack(m);
    return { ...c, id, ok: () => ch.ack(m) };
  } };
}
/** Asks for work until it gets some. */
const work = (p, ms) => s.until('work', async () => { const c = await p.take(); return c && c.claim !== 'drop' ? c : null; }, ms);
/** One sign at least, as every new program gives: only such a one can be silent. */
async function takenAndGone() { await sign('pc.a', [], 0); const id = await order(), a = await program('pc.a'), c = await a.take(); assert.equal(c.claim, 'taken'); return { id, a, first: c.attempt }; }

test('G1 its message went to another program, and it is back at once under its name: the order is made', async () => {
  await begin(); const { id, a, first } = await takenAndGone(); await a.end(); await s.until('it is back in the line', () => s.broker.depth(QUEUE) === 1);
  const b = await program('pc.b'), other = await b.take(); assert.equal(other.why, 'other');
  const back = await program('pc.a'); alive('pc.a', () => []); alive('pc.b', () => []);
  const c = await work(back, 15_000); assert.equal(c.id, id); assert.equal(c.attempt, first + 1); assert.equal((await done(id, c.attempt)).taken, true); c.ok(); assert.equal(row(id).state, 'finished'); await back.end(); await b.end();
}, { timeout: 90_000 });
test('G2 it ends and never comes back: another program makes the order', async () => {
  await begin(); const { id, a } = await takenAndGone(); await a.end(); await s.until('it is back in the line', () => s.broker.depth(QUEUE) === 1);
  const b = await program('pc.b'); assert.equal((await b.take()).why, 'other'); alive('pc.b', () => []);
  const at = Date.now(), c = await work(b, 30_000); assert.ok(Date.now() - at > SILENT - 3000, 'not before it was silent long enough'); assert.equal((await done(id, c.attempt)).taken, true); c.ok(); assert.equal(row(id).state, 'finished'); await b.end();
}, { timeout: 90_000 });
test('G3 it ends in the work, and the broker loses its messages before it is back', async () => {
  await begin(); const { id, a } = await takenAndGone(); await a.end(); await s.until('it is back in the line', () => s.broker.depth(QUEUE) === 1); s.broker.empty();
  const back = await program('pc.a'); alive('pc.a', () => []); const c = await work(back, 15_000); assert.equal((await done(id, c.attempt)).taken, true); c.ok(); assert.equal(row(id).state, 'finished'); await back.end();
}, { timeout: 90_000 });
test('G4 long work without a word about the order: as long as its program says that it has it, nothing happens', async () => {
  await begin(); const { id, a, first } = await takenAndGone(); alive('pc.a', () => [id]); alive('pc.b', () => []);
  await sleep(SILENT * 2); assert.deepEqual({ ...row(id) }, { state: 'processing', worker: 'pc.a', attempt: first }); assert.equal(s.broker.depth(QUEUE), 0, 'and no message is sent'); assert.equal((await done(id, first)).taken, true); await a.end();
}, { timeout: 90_000 });
test('G5 an older program without a list: its sign of life is enough, and so is a word about the order alone', async () => {
  await begin(); const { id, a, first } = await takenAndGone(), stop = alive('pc.a'); alive('pc.b', () => []); await sleep(SILENT * 1.5); assert.equal(row(id).state, 'processing'); stop();
  for (let i = 0; i < 6; i++) { await sleep(SILENT / 4); await progress(id, first); } assert.deepEqual({ ...row(id) }, { state: 'processing', worker: 'pc.a', attempt: first }); await a.end();
}, { timeout: 90_000 });
test('G6 the server was away for longer than that: after its start nothing is taken from a program that works on', async () => {
  await begin(); const { id, a, first } = await takenAndGone(); alive('pc.b', () => []); await sleep(1500); await s.kill(s.api); await sleep(SILENT + 2000); await s.startApi();
  await sleep(SILENT / 3); assert.equal(row(id).state, 'processing'); alive('pc.a', () => [id]); await sleep(SILENT * 1.5); assert.deepEqual({ ...row(id) }, { state: 'processing', worker: 'pc.a', attempt: first }); assert.equal((await done(id, first)).taken, true); await a.end().catch(() => {});
}, { timeout: 120_000 });
test('G7 lists that were written before the claim was there: however many come, nothing is taken away', async () => {
  await begin(); const before = await sign('pc.a', [], 0), { id, a, first } = await takenAndGone(); assert.ok(before, 'the answer to a sign has no `now`');
  for (let i = 0; i < 6; i++) { await sign('pc.a', [], before); await sleep(400); } alive('pc.a', () => [id]); await sleep(2500);
  assert.deepEqual({ ...row(id) }, { state: 'processing', worker: 'pc.a', attempt: first }); await a.end();
}, { timeout: 90_000 });
test('G12 three signs at once after a cut line are one, and the order that is named again begins from zero', async () => {
  await begin(); const { id, a, first } = await takenAndGone(), now = await sign('pc.a', [id], 0); assert.ok(now);
  const all = await Promise.all([1, 2, 3].map(() => sign('pc.a', [], now))); await sleep(2000); assert.equal(row(id).state, 'processing', 'they are one');
  const then = await sign('pc.a', [id], Math.max(...all)), one = await sign('pc.a', [], then); await sleep(1500); assert.equal(row(id).state, 'processing', 'from zero'); assert.equal(row(id).attempt, first);
  await sign('pc.a', [], one); await s.until('two in a row, each after the answer to the one before', () => row(id).state === 'queued', 5000); await a.end();
}, { timeout: 90_000 });
test('G13 at work, fetched ahead and in its outbox: what the list names stays, and only the one it leaves out goes back', async () => {
  await begin(); const a = await program('pc.a'), ids = []; for (let i = 0; i < 4; i++) { ids.push(await order()); const c = await a.take(); assert.equal(c.claim, 'taken'); }
  alive('pc.a', () => ids.slice(0, 3)); await s.until('the one left out', () => row(ids[3]).state === 'queued', 10_000); await sleep(SILENT * 1.5);
  assert.deepEqual(ids.slice(0, 3).map((id) => row(id).state), Array(3).fill('processing')); for (const id of ids.slice(0, 3)) assert.equal((await done(id, 1)).taken, true); await a.end();
}, { timeout: 90_000 });
/** The program of today: its sign of life doesn't say with which name it claims. */
const song = async () => { const r = await s.call('POST', '/api/audio', { kind: 'music', prompt: 'a song', duration: 5 }, { 'x-client-key': 'h'.repeat(40) }); assert.equal(r.code, 200, r.text); return r.data.jobId; };
test('G14 the program of today gives no claim name in its sign: long silent work, and nothing is taken away', async () => {
  await begin(); const id = await order(), a = await program('pc.a'), first = (await a.take()).attempt, sound = await song(); assert.equal((await s.pc('POST', '/claim', { queue: 'audio_queue', jobId: sound, worker: 'pc.sound' })).data.claim, 'taken');
  signs.push(setInterval(() => { s.pc('POST', '/register', { role: 'local', workerId: 'the PC' }).catch(() => {}); }, 700)); alive('pc.b', () => []);
  await sleep(SILENT * 2); assert.deepEqual({ ...row(id) }, { state: 'processing', worker: 'pc.a', attempt: first }); assert.equal(s.db.prepare("SELECT state FROM messages WHERE queue = 'audio' AND key = ?").pluck().get(sound), 'processing');
  assert.equal((await done(id, first)).taken, true); await a.end();
}, { timeout: 90_000 });
test('G15 switched off for the night: silence alone never lets an order fail', async () => {
  await begin(); const { id, a } = await takenAndGone(); await a.end(); alive('pc.b', () => []);
  for (let n = 0; n < 5; n++) { const p = await program('pc.a'), c = await s.until('work', () => p.take(), SILENT * 2).catch(() => null); if (c) c.ok(); await sign('pc.a', c ? [id] : [], 0); await p.end(); if (!c) break; }
  await sleep(SILENT * 1.5); const m = row(id); console.log(`   ${m.state}, attempt ${m.attempt}, its job says ${job(id).status}`); assert.notEqual(m.state, 'failed'); assert.notEqual(job(id).status, 'failed');
}, { timeout: 200_000 });
test('G17 nobody gets through to the server for a while, and then all of them again, one a little later: nothing is taken away', async () => {
  await begin(); const { id, a, first } = await takenAndGone(), stop = alive('pc.b', () => []), quiet = alive('pc.a', () => [id]); await sleep(1500); stop(); quiet(); await sleep(SILENT * 1.5);
  alive('pc.b', () => []); await sleep(SILENT / 2); alive('pc.a', () => [id]); await sleep(SILENT); assert.deepEqual({ ...row(id) }, { state: 'processing', worker: 'pc.a', attempt: first }); assert.equal((await done(id, first)).taken, true); await a.end();
}, { timeout: 90_000 });
test('G18 a name that gave signs once and gives none any more, the folder before this one: its long work stays', async () => {
  await begin(); alive('pc.b', () => []); await sign('pc.a', [], 0); await sleep(SILENT * 0.8); const id = await order(), a = await program('pc.a'), first = (await a.take()).attempt;
  await sleep(SILENT * 2); assert.deepEqual({ ...row(id) }, { state: 'processing', worker: 'pc.a', attempt: first }); await a.end();
}, { timeout: 90_000 });
test('G8 the list of another program takes nothing away', async () => {
  await begin(); const { id, a, first } = await takenAndGone(); alive('pc.a', () => [id]); alive('pc.b', () => []); alive('PC.A', () => []); await sleep(6000);
  assert.deepEqual({ ...row(id) }, { state: 'processing', worker: 'pc.a', attempt: first }); await a.end();
}, { timeout: 90_000 });
test('G9 it was only slow: its result counts as long as nobody has begun anew, and the message that was sent is dropped', async () => {
  await begin(); const { id, a, first } = await takenAndGone(); alive('pc.b', () => []); await s.until('back in the line', () => row(id).state === 'queued', 30_000); assert.equal((await done(id, first, 'https://x.test/late')).taken, true);
  assert.equal(row(id).state, 'finished'); assert.equal(job(id).outputUrl, 'https://x.test/late'); const b = await program('pc.b'); await sleep(1500); const c = await b.take(); if (c) assert.equal(c.claim, 'drop'); await a.end(); await b.end();
}, { timeout: 90_000 });
test('G10 somebody has begun anew: the slow one changes nothing any more, one picture', async () => {
  await begin(); const { id, a, first } = await takenAndGone(), b = await program('pc.b'); let mine = []; alive('pc.b', () => mine); const c = await work(b, 30_000); mine = [id]; assert.equal(c.attempt, first + 1);
  assert.equal((await done(id, first, 'https://x.test/old')).taken, false); assert.equal((await done(id, c.attempt, 'https://x.test/new')).taken, true); assert.equal((await done(id, first, 'https://x.test/old')).taken, false); assert.equal(job(id).outputUrl, 'https://x.test/new'); c.ok(); await a.end(); await b.end();
}, { timeout: 90_000 });
// As the real one does it: at its start it says that it has nothing. Each time it says a word about its work too, which makes its time
// begin anew. So only the number of its starts can end it.
for (const [what, lost, most] of [['its message comes back, as it does at a broker', false, 18], ['the broker loses its message', true, 9]]) test(`G11 a job that ends its program each time comes to an end, with a reason: ${what}`, async () => {
  await begin(); const id = await order(); let begun = 0; alive('pc.a', () => []);
  for (const end = Date.now() + 70_000; job(id).status !== 'failed' && begun <= most && Date.now() < end;) {
    await sign('pc.a', [], 0); const p = await program('pc.a'), c = await p.take(); if (c && c.claim !== 'drop') { begun += 1; await progress(id, c.attempt); }
    await p.end(); await s.until('nobody holds it', () => s.broker.held(QUEUE) === 0); if (c && lost) s.broker.empty(); await sleep(lost ? 400 : 20);
  }
  console.log(`   begun ${begun} times, then ${job(id).status}: ${job(id).error}`); assert.equal(job(id).status, 'failed'); assert.equal(row(id).state, 'failed'); assert.ok(job(id).error); assert.ok(begun <= most, `${begun}`);
}, { timeout: 120_000 });
