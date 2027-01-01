// The PC needs the memory of the card for something else: a run it had begun comes back, keeps its turn and begins again
// when there is room. Nobody else is sent there meanwhile, and everybody can see why it waits.
import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(process.env, { ML_GPU_ON_MS: '600000', ML_GPU_SILENT_MS: '2500', ML_GPU_LOST_MS: '600000', ML_PIECE_LATE_MS: '60000', ML_PIECE_FIRST_MS: '60000', ML_GUEST_AT_ONCE: '20' });
const { browser, close, db, lanes, sleep, tables, until, unpack, worker } = await import('./stand.mjs'), { feeder, madeFile, order } = await import('./file.mjs');
after(close);

const set = { model: 'linear-regression', where: 'gpu', data: { set: 'line', rows: 200 } }, pc = worker(), same = assert.deepEqual;
const line = (id) => tables().q.runById.get({ id }), now = async () => (await browser().get('/status')).data.gpu;
beforeEach(async () => { for (const job of [...lanes.gpu.jobs]) job.gone(); db.prepare("DELETE FROM ml_runs WHERE lane = 'gpu' AND finishedAt IS NULL").run(); for (const { id } of [...lanes.gpu.ahead]) lanes.gpu.forget(id); Object.assign(lanes.gpu, { called: null, seen: null }); await pc.beat({ slots: 1, running: [] }); });
async function takes(id) {
  await until('its turn', async () => (await pc.get('/ml-next')).data?.runId === id);
  const a = await pc.get(`/ml-job/${id}`); same(a.http, 200); return line(id).kind === 'file' ? line(id).attempt : unpack(a.buf).head.attempt;
}
const word = (runId, more = {}) => pc.post('/ml-progress', { runId, step: 1, of: 3, points: [{ step: 1, loss: 0.5 }], ...more });
const result = (runId, more = {}) => pc.post('/ml-complete', { runId, result: { slug: 'linear-regression', scores: { test: { r2: 0.9 }, train: { r2: 0.9 } }, steps: 3 }, state: { w: [1] }, ms: 1000, ...more });
const noRoom = (runId, more = {}) => pc.post('/ml-failed', { runId, code: 'ROOM', ...more });

test('it comes back, keeps its turn, and begins anew when there is room', async () => {
  const [ada, ben] = [browser(), browser()], { id } = await ada.order(set), ears = ada.listen(id), place = line(id).queuedAt;
  same(await takes(id), 1); await word(id);
  const other = await ben.order({ ...set, seed: 2 });
  same((await noRoom(id, { attempt: 1 })).http, 200);
  same([line(id).status, line(id).queuedAt, line(id).ms, line(id).step], ['queued', place, 0, 0]);
  same([(await ada.run(id)).position, (await ben.run(other.id)).position, (await ben.run(other.id)).estimateMs], [1, 2, null]);
  // Until the PC speaks again nobody is sent there.
  const is = await now(); same([is.on, is.waits, is.estimateMs, (await pc.get('/ml-next')).data.runId], [true, 'memory', null, null]);
  await pc.beat({ slots: 1, waits: 'memory', running: [] }); same([(await now()).waits, (await pc.get('/ml-next')).data.runId], ['memory', null]);
  const beat = await pc.beat({ slots: 1, running: [] }); same([beat.data.knows, (await now()).waits], [['ROOM'], null]);
  same(await takes(id), 2); await word(id, { points: [{ step: 1, loss: 0.4 }] });
  same((await result(id, { attempt: 2 })).http, 200); await ears.done;
  same(ears.of('queued').map((e) => e.why), ['new', 'room']); same(ears.of('started').map((e) => [e.attempt, e.goesOn]), [[1, false], [2, false]]);
  // Who opens the page now sees the curve of the second start only.
  const later = ada.listen(id); await later.done; same(later.of('progress').flatMap((e) => e.points.map((p) => p.loss)), [0.4]);
  const log = ears.of('log').flatMap((e) => e.lines ?? [e]); assert.ok(log.length > 0);
  await pc.beat({ off: true }); same([(await now()).on, (await now()).waits], [false, null]);
});

test('who had to go again and again ends, and a PC that goes away meanwhile still has its three tries', async () => {
  const ada = browser(), { id } = await ada.order(set), back = async (code) => { await takes(id); same((await pc.post('/ml-failed', { runId: id, code })).http, 200); await pc.beat({ slots: 1, running: [] }); return line(id).status; };
  for (let k = 0; k < 4; k++) same(await back('ROOM'), 'queued');
  same(await back('CLOSED'), 'queued', 'a start that was given back is no try');
  for (let k = 0; k < 5; k++) same(await back('ROOM'), 'queued');
  same([await back('ROOM'), line(id).code], ['failed', 'BUSY']);
});

test('with a file: it goes on from what was kept, and keeps its turn whichever way it comes back', async () => {
  const [ada, ben] = [browser(), browser()], file = madeFile({ rows: 20_000, size: 2500 }), { id } = await ada.order(order(file, {}, { where: 'gpu' })), f = feeder(ada, id, file), place = line(id).queuedAt;
  await takes(id); same((await pc.get(`/ml-piece/${id}/0/0`)).http, 200); same((await pc.get(`/ml-piece/${id}/0/1`)).http, 200);
  const other = await ben.order(set);
  same((await pc.post('/ml-keep', { runId: id, at: [0, 1], keep: { w: [1] }, release: true, why: 'ROOM' })).http, 200);
  await until('it is back', () => line(id).status !== 'running');
  same([line(id).queuedAt, line(id).pass, line(id).part, (await now()).waits, (await ada.run(id)).position, (await ben.run(other.id)).position], [place, 0, 1, 'memory', 1, 2]);
  await pc.beat({ slots: 1, running: [] }); await takes(id); same((await pc.get(`/ml-piece/${id}/0/1`)).http, 200);
  same((await noRoom(id)).http, 200); same([line(id).queuedAt, line(id).part], [place, 1]);
  // The tenth time without having learned anything new it rests, and its person can let it go on.
  for (let k = 0; k < 7; k++) { await pc.beat({ slots: 1, running: [] }); await takes(id); await noRoom(id); same(line(id).status === 'paused', false, `${k}`); }
  await pc.beat({ slots: 1, running: [] }); await takes(id); await noRoom(id); same([line(id).status, line(id).why], ['paused', 'card']);
  f.stop();
});

test('the visitor pauses it in the same moment: then it rests, and does not stand in the line', async () => {
  const ada = browser(), file = madeFile({ rows: 20_000, size: 2500, modified: 3 }), { id } = await ada.order(order(file, {}, { where: 'gpu' })), f = feeder(ada, id, file);
  await takes(id); same((await pc.get(`/ml-piece/${id}/0/0`)).http, 200); await ada.post(`/runs/${id}/pause`);
  await pc.post('/ml-keep', { runId: id, at: [0, 0], keep: { w: [1] }, release: true, why: 'ROOM' });
  await until('it rests', () => line(id).status === 'paused'); same([line(id).why, (await now()).waits], ['visitor', null]);
  f.stop();
});

test('where it trains was left open: what came back may go to the server', async () => {
  // The server can't take anybody at first, so it goes to the card.
  const { work } = lanes.server, { free } = work, ada = browser(); work.free = () => 'busy'; let id;
  try { ({ id } = await ada.order({ ...set, where: 'auto' })); same(line(id).lane, 'gpu'); await takes(id); await word(id); } finally { work.free = free; }
  await noRoom(id);
  const run = await ada.ends(id); same([run.status, run.where], ['done', 'server']);
});

test('up to four at work, as many as the PC says, and never more than two on their way to it', async () => {
  const people = [1, 2, 3, 4, 5].map(() => browser()), ids = []; for (const [k, me] of people.entries()) ids.push((await me.order({ ...set, seed: k + 20 })).id);
  await pc.beat({ slots: 9, running: [] }); same((await now()).slots, 4);
  await takes(ids[0]); await takes(ids[1]); await sleep(300);
  same((await pc.get('/ml-next')).data.runId, null, 'what the PC has not got yet lies in the memory of this server');
  await word(ids[0]); await word(ids[1]); await takes(ids[2]); await takes(ids[3]); await word(ids[2]); await word(ids[3]);
  same([(await pc.get('/ml-next')).data.runId, lanes.gpu.jobs.length], [null, 4]);
  // Its memory gets less: who works goes on, and nobody new begins.
  await pc.beat({ slots: 4, waits: 'memory', running: ids.slice(0, 4) }); same((await word(ids[0])).http, 200);
  await result(ids[0]); await people[0].ends(ids[0]); await sleep(300); same((await pc.get('/ml-next')).data.runId, null);
  await pc.beat({ slots: 4, running: ids.slice(1, 4) }); await takes(ids[4]);
});

test('a run that was lost to us and is still trained there takes its place until the PC has heard of it, or its result is here', async () => {
  const [ada, ben, cleo] = [browser(), browser(), browser()], lose = async (id) => { await until('it is lost', () => !lanes.gpu.jobOf(id), 20_000); };
  const a = await ada.order(set); await pc.beat({ slots: 1, running: [] }); await takes(a.id); await word(a.id, { attempt: 1 }); await lose(a.id);
  const b = await ben.order({ ...set, seed: 31 });
  // The PC is back, counts the run among its places, and its training is over already: there is no room for another one.
  await pc.beat({ slots: 1, running: [a.id] }); await sleep(300); same([(await pc.get('/ml-next')).data.runId, (await now()).slots], [null, 0]);
  same((await result(a.id, { attempt: 1 })).http, 200); same((await ada.run(a.id)).status, 'done');
  await takes(b.id); await word(b.id, { attempt: 1 }); await lose(b.id);
  // This one still trains, and asks first. From then on the PC counts without it.
  const c = await cleo.order({ ...set, seed: 32 }); await pc.beat({ slots: 1, running: [b.id] }); same((await now()).slots, 0);
  same((await word(b.id, { attempt: 1 })).code, 'LOST'); await pc.beat({ slots: 1, running: [b.id] }); same((await now()).slots, 1);
  await takes(c.id); await word(c.id); same((await result(b.id, { attempt: 1 })).http, 200); same((await ben.run(b.id)).status, 'done');
  same(lanes.gpu.jobs.map((job) => job.run.id), [c.id]);
});
