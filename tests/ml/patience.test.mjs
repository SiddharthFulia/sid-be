// How long somebody waits for a card that can't take anybody.
import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(process.env, { ML_GPU_ON_MS: '600000', ML_GPU_SILENT_MS: '600000', ML_GPU_LOST_MS: '600000', ML_GPU_BUSY_MS: '700', ML_GPU_ROOM_MS: '6000', ML_PIECE_LATE_MS: '60000', ML_PIECE_FIRST_MS: '60000', ML_GUEST_AT_ONCE: '20' });
const { browser, close, lanes, sleep, tables, until, worker } = await import('./stand.mjs'), { feeder, madeFile, order } = await import('./file.mjs');
const { doneIn } = await import('../../services/ml/place.js');
after(close);

const set = { model: 'linear-regression', where: 'gpu', data: { set: 'line', rows: 200 } }, pc = worker(), same = assert.deepEqual;
const line = (id) => tables().q.runById.get({ id });
beforeEach(async () => { await pc.beat({ slots: 4, running: lanes.gpu.jobs.map((job) => job.run.id) }); });
async function takes(id) { await until('its turn', async () => (await pc.get('/ml-next')).data?.runId === id); same((await pc.get(`/ml-job/${id}`)).http, 200); await pc.post('/ml-progress', { runId: id, step: 1, of: 3 }); }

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
