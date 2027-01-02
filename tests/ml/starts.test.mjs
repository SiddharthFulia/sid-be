// A word of the PC that was under way for too long, or that it sent once more because the answer was lost: it speaks of a start that
// is over, and the run has begun again since then. Nothing happens to the new start, whatever the run has been through meanwhile.
import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(process.env, { ML_GPU_ON_MS: '600000', ML_GPU_SILENT_MS: '600000', ML_GPU_LOST_MS: '600000', ML_PIECE_LATE_MS: '60000', ML_PIECE_FIRST_MS: '60000', ML_GUEST_AT_ONCE: '20' });
const { browser, close, db, lanes, tables, until, worker } = await import('./stand.mjs'), { feeder, madeFile, order } = await import('./file.mjs');
after(close);

const set = { model: 'linear-regression', where: 'gpu', data: { set: 'line', rows: 200 } }, pc = worker(), same = assert.deepEqual;
const line = (id) => tables().q.runById.get({ id }), beat = () => pc.beat({ slots: 1, running: [] });
beforeEach(async () => { for (const job of [...lanes.gpu.jobs]) job.gone(); db.prepare('DELETE FROM ml_runs WHERE finishedAt IS NULL').run(); for (const { id } of [...lanes.gpu.ahead]) lanes.gpu.forget(id); Object.assign(lanes.gpu, { called: null, seen: null }); await beat(); });
/** The PC takes the run whose turn it is. Gives the number of this start, as the PC reads it. */
async function takes(id) {
  await beat(); await until('its turn', async () => (await pc.get('/ml-next')).data?.runId === id);
  const { http, buf } = await pc.get(`/ml-job/${id}`); same(http, 200); return JSON.parse(buf.toString('utf8', 8, 8 + buf.readUInt32LE(4))).attempt;
}
const closed = (runId, attempt) => pc.post('/ml-failed', { runId, attempt, code: 'CLOSED', message: 'The worker on the PC was closed' });
const turnOver = (runId, attempt, part) => pc.post('/ml-keep', { runId, attempt, at: [0, part], keep: { w: [part] }, release: true });
/** Every word of these starts once more: the run goes on as if nothing had been said. */
async function late(id, numbers) {
  const was = JSON.stringify(line(id)); same(line(id).status, 'running');
  for (const n of numbers) for (const code of ['CLOSED', 'ROOM', 'FAILED']) same([code, (await pc.post('/ml-failed', { runId: id, attempt: n, code })).code], [code, 'OVER'], `start ${n} of ${numbers}`);
  for (const n of numbers) { same((await pc.post('/ml-stopped', { runId: id, attempt: n })).http, 410); if (line(id).kind === 'file') same((await turnOver(id, n, 0)).http, 410); }
  same(JSON.stringify(line(id)), was); same(lanes.gpu.jobOf(id)?.ended ?? true, false);
}

test('the PC was closed: the same word once more, after the run has begun again', async () => {
  const { id } = await browser().order(set), one = await takes(id); same((await closed(id, one)).http, 200);
  const two = await takes(id); same([one, two], [1, 2]); await late(id, [one]); same((await closed(id, two)).http, 200); same(line(id).status, 'queued');
});
test('with a file: its turn was over in between, and that it gave its place back comes a second time too', async () => {
  const ada = browser(), file = madeFile({ rows: 20_000, size: 2500 }), { id } = await ada.order(order(file, {}, { where: 'gpu' })), f = feeder(ada, id, file), numbers = [];
  const learns = async (part) => same((await pc.get(`/ml-piece/${id}/0/${part}`)).http, 200);
  numbers.push(await takes(id)); await learns(0); same((await closed(id, numbers[0])).http, 200);
  for (const part of [1, 2, 3]) { numbers.push(await takes(id)); for (let k = line(id).part; k < part; k++) await learns(k); same((await turnOver(id, numbers.at(-1), part)).http, 200); await until('it is back', () => line(id).status !== 'running'); }
  const now = await takes(id); await learns(3); await late(id, numbers); same(line(id).part, 3, 'what it has learned stays'); same(new Set([...numbers, now]).size, 5); f.stop();
});
test('it was paused, and its visitor let it go on', async () => {
  const ada = browser(), file = madeFile({ rows: 20_000, size: 2500 }), { id } = await ada.order(order(file, {}, { where: 'gpu' })), f = feeder(ada, id, file);
  const one = await takes(id); same((await closed(id, one)).http, 200); same((await ada.post(`/runs/${id}/pause`)).http, 200); same(line(id).status, 'paused');
  same((await ada.post(`/runs/${id}/resume`, { print: file.print })).http, 200); const two = await takes(id); await late(id, [one]); assert.ok(two > one); f.stop();
});
test('the server before did not count its starts: what the PC is at work on goes on under the number it knows, and the next start has another one', async () => {
  const { id } = await browser().order(set); await takes(id); same((await closed(id, 1)).http, 200); await takes(id);
  const job = lanes.gpu.jobOf(id); db.prepare('UPDATE ml_runs SET starts = 0 WHERE id = ?').run(id); job.run.starts = 0; same(line(id).attempt, 2);
  same([(await closed(id, 1)).http, (await pc.post('/ml-progress', { runId: id, attempt: 2, step: 1, of: 3, points: [] })).http, (await closed(id, 2)).http], [410, 200, 200]);
  same(await takes(id), 3); await late(id, [1, 2]);
});
test('it was moved to the server and back', async () => {
  const ada = browser(), { id } = await ada.order(set), one = await takes(id); same((await closed(id, one)).http, 200);
  const { work } = lanes.server; lanes.server.work = { ...work, free: () => 'busy' };                    // nobody begins it there
  try { for (const where of ['server', 'gpu']) { const r = await ada.post(`/runs/${id}/move`, { where }); same(r.http, 200, JSON.stringify(r)); } } finally { lanes.server.work = work; }
  const two = await takes(id); await late(id, [one]); assert.ok(two > one);
  // The PC is away for too long. Its result counts when it comes late, under the number of this start and no other.
  lanes.gpu.jobOf(id).heard = Date.now() - 700_000; await until('it is lost', () => line(id).status === 'queued');
  const result = (attempt) => pc.post('/ml-complete', { runId: id, attempt, result: { slug: 'linear-regression', scores: { test: { r2: 0.9 }, train: { r2: 0.9 } }, steps: 3 }, state: { w: [1] }, ms: 1000 });
  same([(await result(one)).http, (await result(two)).http, line(id).status], [410, 200, 'done']);
});
