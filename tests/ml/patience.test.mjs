// How long somebody waits for a card that can't take anybody, and how much of the day of everybody the card has used:
// each moment once, however many trainings it had then.
import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(process.env, { ML_GPU_ON_MS: '600000', ML_GPU_SILENT_MS: '600000', ML_GPU_LOST_MS: '600000', ML_GPU_BUSY_MS: '700', ML_GPU_ROOM_MS: '6000', ML_PIECE_LATE_MS: '60000', ML_PIECE_FIRST_MS: '60000', ML_GUEST_AT_ONCE: '20', ML_GUEST_GPU_SECONDS_PER_DAY: '3600' });
const { browser, close, db, lanes, sleep, tables, until, worker } = await import('./stand.mjs'), { feeder, madeFile, order } = await import('./file.mjs');
const { doneIn } = await import('../../services/ml/place.js'), { addWork } = await import('../../services/ml/limits.js'), { LIMITS } = await import('../../services/ml/config.js'), { guestOwner } = await import('../../services/ml/who.js');
after(close);

const set = { model: 'linear-regression', where: 'gpu', data: { set: 'line', rows: 200 } }, pc = worker(), same = assert.deepEqual;
const line = (id) => tables().q.runById.get({ id }), jobOf = (id) => lanes.gpu.jobOf(id);
const used = (name) => db.prepare("SELECT COALESCE(SUM(count), 0) FROM swarm_rate WHERE bucket LIKE ? || ':%'").pluck().get(`ml:time:gpu:${name}`);
const near = (n, wanted, what) => assert.ok(n >= wanted - 1 && n <= wanted + 8, `${what}: ${n} instead of ${wanted}`);
beforeEach(async () => { await pc.beat({ slots: 4, running: lanes.gpu.jobs.map((job) => job.run.id) }); });
async function takes(id) { await until('its turn', async () => (await pc.get('/ml-next')).data?.runId === id); same((await pc.get(`/ml-job/${id}`)).http, 200); await pc.post('/ml-progress', { runId: id, step: 1, of: 3 }); return jobOf(id); }
const result = async (runId) => same((await pc.post('/ml-complete', { runId, result: { slug: 'linear-regression', scores: { test: { r2: 0.9 }, train: { r2: 0.9 } }, steps: 3 }, state: { w: [1] }, ms: 1000 })).http, 200);

test('only the memory of the PC is missing: it keeps its turn far longer than for a PC that does something else, and hears no number', async () => {
  const me = browser(), from = Date.now(), { id } = await me.order(set);
  await pc.beat({ slots: 4, waits: 'memory', running: [] });
  while (Date.now() - from < 3000) { const run = await me.run(id); same([run.status, run.position, run.estimateMs], ['queued', 1, null]); await sleep(300); }
  // The PC does something else for a moment as well, and then only its memory is missing again.
  await pc.beat({ slots: 4, busy: 'other', waits: 'memory', running: [] }); await sleep(100); await pc.beat({ slots: 4, waits: 'memory', running: [] }); await sleep(1000);
  same(line(id).status, 'queued');
  const run = await me.ends(id, 20_000); same([run.status, run.code], ['failed', 'WAITED']); assert.ok(Date.now() - from >= 6000, `${Date.now() - from} ms`);
});

test('the PC does something else, whatever its memory says: the short time counts', async () => {
  const me = browser(), { id } = await me.order(set), from = Date.now();
  await pc.beat({ slots: 4, busy: 'other', waits: 'memory', running: [] });
  same((await me.ends(id, 5000)).code, 'WAITED'); assert.ok(Date.now() - from < 5000);
});

test('with a file that has learned something: it rests at the end of that time', async () => {
  const me = browser(), file = madeFile({ rows: 20_000, size: 2500 }), { id } = await me.order(order(file, {}, { where: 'gpu' })), f = feeder(me, id, file);
  await takes(id); for (const part of [0, 1]) await until('a piece', async () => (await pc.get(`/ml-piece/${id}/0/${part}`)).http === 200);
  await pc.beat({ slots: 4, waits: 'memory', running: [id] });
  same((await pc.post('/ml-keep', { runId: id, at: [0, 1], keep: { w: [1] }, release: true, why: 'ROOM' })).http, 200);
  await sleep(2500); assert.notEqual(line(id).status, 'paused');
  await until('it rests', () => line(id).status === 'paused', 20_000); same([line(id).why, line(id).part], ['card', 1]);
  f.stop();
});

test('whoever left open where it trains is not sent to a card without memory for the sake of a few minutes', async () => {
  const me = browser(), { id } = await me.order(set), run = line(id), is = doneIn('gpu', run); await pc.beat({ slots: 4, waits: 'memory', running: [] });
  const later = doneIn('gpu', run) - is; assert.ok(later > 25 * 60_000 && later < 35 * 60_000, `${later} ms later`);
  await pc.beat({ slots: 4, running: [] }); await me.del(`/runs/${id}`);
});

test('two at work at the same time use the day of everybody once, and each its own', async () => {
  const [ada, ben, cleo] = [browser(), browser(), browser()], own = (me) => used(guestOwner(me.key)), before = used('all');
  const a = await ada.order(set); const one = await takes(a.id); const b = await ben.order({ ...set, seed: 2 }); const two = await takes(b.id);
  // Ada's for a hundred seconds, Ben's for forty of them. His ends first.
  Object.assign(one, { since: Date.now() - 100_000 }); Object.assign(two, { since: Date.now() - 60_000 });
  await result(b.id); near(used('all') - before, 60, 'after Ben');
  await result(a.id); near(used('all') - before, 100, 'after both'); near(own(ada), 100, 'Ada'); near(own(ben), 60, 'Ben');
  // Cleo's began before both, and was alone for thirty seconds.
  const c = await cleo.order({ ...set, seed: 3 }); Object.assign(await takes(c.id), { since: Date.now() - 130_000 });
  await result(c.id); near(used('all') - before, 130, 'after Cleo'); near(own(cleo), 130, 'Cleo');
});

test('two that were at work apart, and a third over both: only the time between them is new', () => {
  const begin = Date.now() - 7_200_000, work = (from, to) => { const before = used('all'); addWork('guest:apart', '10.9.0.1', 'gpu', begin + from * 1000, begin + to * 1000); return used('all') - before; };
  same([work(0, 10), work(50, 60), work(5, 55), work(0, 60)], [10, 10, 40, 0]);
});

test('a file goes on as long as the day of everybody lasts, however many were at work beside it', async () => {
  const [ada, ben] = [browser(), browser()], file = madeFile({ rows: 20_000, size: 2500, modified: 5 }), all = LIMITS.allGpuSeconds;
  const a = await ada.order(order(file, {}, { where: 'gpu' })), f = feeder(ada, a.id, file), one = await takes(a.id), b = await ben.order({ ...set, seed: 4 }), two = await takes(b.id);
  Object.assign(one, { since: Date.now() - 1_000_000 }); Object.assign(two, { since: Date.now() - 1_000_000 });
  try {
    await result(b.id);
    // Five hundred seconds of the day are left, and the thousand of this file are in it already.
    LIMITS.allGpuSeconds = used('all') + 500; one.beat(); same([one.leaving ?? null, jobOf(a.id) === one], [null, true]);
    LIMITS.allGpuSeconds = used('all') - 1; one.beat(); same(one.leaving, 'time');
  } finally { LIMITS.allGpuSeconds = all; f.stop(); }
});
