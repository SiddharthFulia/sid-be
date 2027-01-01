// The network of the PC is away for too long while it trains. It goes on without us, and its result counts when it comes late:
// for this PC, for this start, and as long as nothing else became of the run.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(process.env, { ML_GPU_ON_MS: '60000', ML_GPU_SILENT_MS: '700', ML_GPU_LOST_MS: '60000', ML_GPU_BUSY_MS: '900' });
const { browser, close, lanes, second, sleep, tables, until, unpack, worker } = await import('./stand.mjs');
after(close);

const set = { model: 'linear-regression', where: 'gpu', data: { set: 'line', rows: 200 } }, pc = worker(), same = assert.deepEqual;
const line = (id) => tables().q.runById.get({ id });
const result = (runId, attempt, more = {}) => ({ runId, attempt, result: { slug: 'linear-regression', scores: { test: { r2: 0.9 }, train: { r2: 0.95 } }, values: { loss: 0.1 }, steps: 3 }, state: { w: [1, 2] }, ms: 4000, temperature: 61, memory: 5e8, ...more });
/** The PC takes the run whose turn it is, and says one word. Gives which start of it that is. */
async function takes(id, at = pc) {
  await until('its turn', async () => (await at.get('/ml-next')).data?.runId === id);
  const job = await at.get(`/ml-job/${id}`); assert.equal(job.http, 200);
  const { attempt } = unpack(job.buf).head;
  assert.equal((await at.post('/ml-progress', { runId: id, attempt, step: 1, of: 3, points: [{ step: 1, loss: 0.5 }] })).http, 200);
  return attempt;
}
/** And is silent for too long. */
const lose = (id, status = 'queued') => until('it is lost', () => line(id).status === status && !lanes.gpu.jobOf(id));

test('late and right: in the line again, and after the last try; the next one at work is not disturbed', async () => {
  const [ada, ben] = [browser(), browser()]; await pc.beat();
  const { id } = await ada.order(set), ears = ada.listen(id);
  assert.equal(await takes(id), 1); await lose(id);
  const other = await ben.order({ ...set, seed: 5 });
  // Ada's run is first in the line again, and Ben's one is taken by nobody yet. Its result comes, and it is over.
  const a = await pc.post('/ml-complete', result(id, 1)); same([a.http, a.data.ok], [200, true], a.buf.toString());
  const run = await ada.run(id);
  same([run.status, !!run.modelId, run.scores.test.r2, run.code], ['done', true, 0.9, null]); assert.ok(run.ms >= 4000 && run.ms < 5000, `${run.ms}`);
  await ears.done; same(ears.of('done').length, 1);
  same(ears.of('progress').length, 1, 'what it had drawn is still there');
  assert.equal((await pc.get('/ml-next')).data.runId, other.id);

  // Three times away: it ended as GPU_LOST. Somebody else has the slot when the result comes.
  await takes(other.id); await lose(other.id); await takes(other.id); await lose(other.id);
  const third = await takes(other.id); same(third, 3); await lose(other.id, 'failed');
  same(line(other.id).code, 'GPU_LOST');
  const next = await ada.order({ ...set, seed: 6 }); await takes(next.id);
  same((await pc.post('/ml-complete', result(other.id, third))).http, 200);
  same([(await ben.run(other.id)).status, (await ben.run(other.id)).code, !!(await ben.run(other.id)).modelId], ['done', null, true]);
  same(lanes.gpu.jobs.map((job) => job.run.id), [next.id]);
  // Whoever reads its events now comes to the end that counts, and hears of no other.
  const later = ben.listen(other.id); await later.done;
  same([later.of('failed').length, later.of('done').length, later.events.at(-1).type], [0, 1, 'run.done']);
  const list = (await ben.get('/runs')).data.items; same(list.map((r) => r.status), ['done']);
  same((await pc.post('/ml-complete', result(next.id, 1))).http, 200);
  await ada.ends(next.id);
});

test('twice, from another PC, for another start, late as failed: nothing changes', async () => {
  const ada = browser(); await pc.beat();
  const { id } = await ada.order(set), attempt = await takes(id); await lose(id);
  const was = JSON.stringify(line(id)), stranger = worker(undefined, 'another-pc');
  same((await stranger.post('/ml-complete', result(id, attempt))).http, 410);
  same((await pc.post('/ml-complete', result(id, attempt + 1))).http, 410);
  same((await pc.post('/ml-complete', result(id, undefined))).http, 410, 'a worker of before says nothing of its start');
  same((await pc.post('/ml-failed', { runId: id, attempt, code: 'MEMORY' })).http, 410);
  same(JSON.stringify(line(id)), was);
  // Two at the same moment are one result with one model, told once and counted once.
  const ears = ada.listen(id), counted = () => tables().q.days.all({ from: '' }).filter((d) => d.ending === 'done').reduce((n, d) => n + d.runs, 0), before = counted();
  same((await Promise.all([1, 2].map(() => pc.post('/ml-complete', result(id, attempt))))).map((a) => a.http), [200, 200]);
  await ears.done; same([counted() - before, tables().p.events.all({ id, after: 0, limit: 1000 }).filter((e) => e.type === 'run.done').length], [1, 1]);
  const done = JSON.stringify(line(id));
  same((await pc.post('/ml-complete', result(id, attempt, { state: { w: [9] } }))).http, 200);
  same((await pc.post('/ml-failed', { runId: id, attempt, code: 'MEMORY' })).http, 200);
  same(JSON.stringify(line(id)), done);
  same((await ada.get('/models')).data.items.length, 1);
  same((await ada.get(`/runs/${id}/model`)).data.state, { w: [1, 2] });
});

test('begun again, stopped or deleted meanwhile: the PC hears that it is over', async () => {
  const ada = browser(); await pc.beat();
  // Begun again, by the same PC: a word about the start before says nothing about this one.
  const { id } = await ada.order(set); await takes(id); await lose(id);
  same(await takes(id), 2);
  same((await pc.post('/ml-complete', result(id, 1, { state: { w: [7] } }))).http, 410);
  same((await pc.post('/ml-progress', { runId: id, attempt: 1, step: 2, of: 3, points: [] })).http, 410);
  same([line(id).status, line(id).attempt], ['running', 2]);
  same((await pc.post('/ml-complete', result(id, 2))).http, 200); same((await ada.ends(id)).status, 'done');

  const two = await ada.order({ ...set, seed: 7 }); await takes(two.id); await lose(two.id);
  await ada.post(`/runs/${two.id}/stop`); const stopped = await ada.ends(two.id); same(stopped.status, 'stopped');
  await pc.post('/ml-complete', result(two.id, 1)); same([(await ada.run(two.id)).status, (await ada.run(two.id)).modelId ?? null], ['stopped', null]);

  const three = await ada.order({ ...set, seed: 8 }); await takes(three.id); await lose(three.id);
  await ada.del(`/runs/${three.id}`);
  same((await pc.post('/ml-complete', result(three.id, 1))).http, 410);
  same((await ada.get(`/runs/${three.id}`)).http, 404);
  same((await ada.get('/models')).data.items.length, 1);
});

test('no room for its model: the result counts, and it says that the model is not kept', async () => {
  const { LIMITS } = await import('../../services/ml/config.js'), ada = browser(), most = LIMITS.models; await pc.beat();
  const { id } = await ada.order(set), ears = ada.listen(id); await takes(id); await lose(id);
  LIMITS.models = { guest: 0, account: 0 };
  try { same((await pc.post('/ml-complete', result(id, 1))).http, 200); } finally { LIMITS.models = most; }
  await ears.done; const [done] = ears.of('done');
  assert.ok(done.notKept, JSON.stringify(done).slice(0, 300)); same((await ada.run(id)).modelId ?? null, null);
});

test('the PC is there again and still trains: it hears LOST, goes on, and nobody gets the run meanwhile', async () => {
  const [ada, ben] = [browser(), browser()]; await pc.beat();
  const { id } = await ada.order(set); await takes(id); await lose(id);
  const other = await ben.order({ ...set, seed: 5 }), word = (attempt) => pc.post('/ml-progress', { runId: id, attempt, step: 2, of: 3, points: [] });
  await pc.beat({ running: [id] });
  const a = await word(1), b = await word(2); same([a.http, a.code, b.http, b.code], [410, 'LOST', 410, 'OVER']);
  // The next one is called, and not the run the PC still works on.
  await takes(other.id); same((await pc.get(`/ml-job/${id}`)).http, 410); same(line(id).attempt, 1);
  same((await pc.post('/ml-complete', result(other.id, 1))).http, 200); await ben.ends(other.id);
  same((await pc.post('/ml-complete', result(id, 1))).http, 200); same([(await ada.run(id)).status, (await word(1)).code], ['done', 'OVER']);
  // It has thrown it away: then it begins again.
  const again = await ada.order({ ...set, seed: 9 }); await takes(again.id); await pc.beat({ running: [again.id] }); await lose(again.id);
  await sleep(200); same((await pc.get('/ml-next')).data.runId, null);
  await pc.beat({ running: [] }); same(await takes(again.id), 2);
  await pc.post('/ml-complete', result(again.id, 2)); await ada.ends(again.id); await pc.beat();
});

test('away for so long that it ended as WAITED', async () => {
  const ada = browser(); await pc.beat();
  const { id } = await ada.order(set); await takes(id); await lose(id);
  await pc.beat({ busy: 'other' });                                    // the same as off for those who wait
  same((await ada.ends(id)).code, 'WAITED');
  same((await pc.post('/ml-complete', result(id, 1))).http, 200); same((await ada.run(id)).status, 'done');
  await pc.beat();
});

test('this server was restarted in that time', async () => {
  const ada = browser(), env = { ML_GPU_ON_MS: '60000', ML_GPU_SILENT_MS: '700', ML_GPU_BUSY_MS: '600000' };
  let server = await second({ env }), at = worker(undefined, undefined, server.base); ada.base = server.base; await at.beat();
  const { id } = await ada.order(set); await takes(id, at);
  await server.kill(); await sleep(300);
  server = await second({ folder: server.folder, env }); ada.base = server.base; at = worker(undefined, undefined, server.base);
  await until('it is lost', async () => (await ada.run(id)).status === 'queued');
  await server.kill();
  server = await second({ folder: server.folder, env }); ada.base = server.base; at = worker(undefined, undefined, server.base);
  same((await at.post('/ml-complete', result(id, 1))).http, 200);
  const run = await ada.run(id); same([run.status, !!run.modelId], ['done', true]);
  await server.stop();
});
