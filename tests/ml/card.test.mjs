// The graphics card, with a worker that a test plays itself, and once with one that really trains (pc.mjs): the token,
// one run at a time, stop, a card that is off, busy, warm or goes away in the middle, and pieces of a file.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

Object.assign(process.env, { ML_GPU_ON_MS: '1500', ML_GPU_SILENT_MS: '3000', ML_GPU_BUSY_MS: '900', ML_GPU_POLL_MS: '300', ML_GPU_SLICE_MS: '300', ML_PIECE_LATE_MS: '2000', ML_PIECE_FIRST_MS: '1500', ML_GUEST_AT_ONCE: '4' });
const { base, browser, close, config, lanes, sleep, tables, until, unpack, vault, worker } = await import('./stand.mjs');
const { feeder, madeFile, order, same } = await import('./file.mjs');

after(close);
const pc = worker(), set = { model: 'linear-regression', where: 'gpu', data: { set: 'line', rows: 200 } };
let beating = null;
const on = async (more = {}) => { clearInterval(beating); await pc.beat(more); beating = setInterval(() => pc.beat(more), 300); };
const off = async () => { clearInterval(beating); await pc.beat({ off: true }); };
after(() => clearInterval(beating));
const fetchNext = async () => { const runId = await until('a run is called', async () => (await pc.get('/ml-next')).data?.runId); const a = await pc.get(`/ml-job/${runId}`); assert.equal(a.http, 200, a.buf.toString().slice(0, 200)); return { runId, ...unpack(a.buf, { rows: 2e6 }) }; };
/** The job of a file has no numbers in it, only its head. */
const fetchFile = async (id) => { await until('the run is called', async () => (await pc.get('/ml-next')).data?.runId === id); assert.equal((await pc.get(`/ml-job/${id}`)).http, 200); };
const finish = (runId, more = {}) => pc.post('/ml-complete', { runId, result: { slug: 'linear-regression', scores: { test: { r2: 0.9 }, train: { r2: 0.95 } }, values: { loss: 0.1 }, steps: 3 }, state: { w: [1, 2] }, ms: 30, temperature: 61, memory: 5e8, ...more });

test('nobody without the secret of the PC', async () => {
  const me = browser(); await on();
  const { id } = await me.order(set);
  for (const other of [worker('wrong'), worker('')]) for (const [method, url] of [['get', '/ml-next'], ['get', `/ml-job/${id}`], ['get', `/ml-piece/${id}/0/0`], ['post', '/ml-beat'], ['post', '/ml-progress'], ['post', '/ml-keep'], ['post', '/ml-complete'], ['post', '/ml-failed'], ['post', '/ml-stopped']]) {
    const a = await other[method](url, { runId: id });
    assert.deepEqual([a.http, a.code, a.data], [401, 'UNAUTHORIZED', null], url);
  }
  assert.equal((await me.run(id)).status, 'queued');
  await me.post(`/runs/${id}/stop`);
});

test('a run from the order to its model, and what everybody sees of the card', async () => {
  const me = browser(); await on({ temperature: 55 });
  const before = (await me.get('/status')).data.gpu;
  assert.deepEqual([before.on, before.temperature, before.busy], [true, 55, null]);
  const { id } = await me.order(set), ears = me.listen(id), job = await fetchNext();
  assert.deepEqual([job.runId, job.head.model, job.n, job.d, job.y.length, job.head.data.kind, job.head.budget.memory], [id, 'linear-regression', 200, 1, 200, 'set', 3 * 1024 ** 3]);
  assert.ok(job.X instanceof Float32Array && !JSON.stringify(job.head).includes('owner') && !JSON.stringify(job.head).includes('k:'));
  for (let step = 1; step <= 3; step++) assert.deepEqual((await pc.post('/ml-progress', { runId: id, phase: 'fit', step, of: 3, points: [{ step, loss: 1 / step }], temperature: 60 + step, memory: 4e8 })).data, { ok: true, stop: false, giveBack: false });
  assert.equal((await me.run(id)).status, 'running');
  assert.deepEqual((await finish(id)).data, { ok: true });
  const run = await me.ends(id);
  assert.deepEqual([run.status, run.scores.test.r2, run.temperature, run.memory, run.curves.loss], ['done', 0.9, 63, 5e8, [1, 0.5, 0.333333]]);
  assert.deepEqual((await me.get(`/runs/${id}/model`)).data.state, { w: [1, 2] });
  await ears.done;
  assert.deepEqual(ears.events.filter((e) => e.seq && e.type !== 'run.log').map((e) => e.type), ['run.queued', 'run.started', 'run.progress', 'run.progress', 'run.progress', 'run.done']);
  // The answer was lost and the PC says it again; then something about a run that is over.
  assert.equal((await finish(id)).http, 200);
  assert.equal((await pc.post('/ml-progress', { runId: id, step: 9 })).http, 410);
});

test('one at a time, only for the PC that took it, and the order is the fair one', async () => {
  const ada = browser(), ben = browser(); await on();
  const a1 = await ada.order(set), a2 = await ada.order(set), b = await ben.order(set), first = await fetchNext();
  assert.equal(first.runId, a1.id);
  assert.equal((await pc.get('/ml-next')).data.runId, null);
  assert.equal((await pc.get(`/ml-job/${b.id}`)).http, 410);
  const thief = worker(process.env.GPU_WORKER_TOKEN, 'another-pc');
  for (const [method, url] of [['get', `/ml-job/${a1.id}`], ['post', '/ml-complete'], ['post', '/ml-progress']]) assert.equal((await thief[method](url, { runId: a1.id, result: {} })).http, 410, url);
  // The same PC may ask for the same job again: the answer to the first time was lost.
  assert.equal((await pc.get(`/ml-job/${a1.id}`)).http, 200);
  await finish(a1.id);
  assert.equal((await fetchNext()).runId, b.id);
  await finish(b.id);
  assert.equal((await fetchNext()).runId, a2.id);
  await finish(a2.id);
});

test('stop: the PC hears it with its next word', async () => {
  const me = browser(); await on();
  const { id } = await me.order(set); await fetchNext();
  await me.post(`/runs/${id}/stop`);
  const t = performance.now();
  assert.equal((await pc.post('/ml-progress', { runId: id, step: 1, of: 9, points: [] })).data.stop, true);
  await pc.post('/ml-stopped', { runId: id });
  assert.equal((await me.ends(id)).status, 'stopped');
  assert.ok(performance.now() - t < 3000);
  // One that was deleted wants nothing any more.
  const gone = await me.order(set); await fetchNext();
  await me.post(`/runs/${gone.id}/stop`); await me.del(`/runs/${gone.id}`);
  assert.equal((await pc.post('/ml-progress', { runId: gone.id, step: 1, of: 9, points: [] })).http, 410);
  // And when the PC says nothing at all it is over after six seconds.
  const two = await me.order(set); await fetchNext();
  await me.post(`/runs/${two.id}/stop`);
  assert.equal((await me.ends(two.id, 8000)).status, 'stopped');
});

test('stop of a run with a file: a piece that was asked for is no end, so what was learned still comes', async () => {
  const me = browser(), file = madeFile({ rows: 200_000, size: 2500 }); await on();
  const { id } = await me.order(order(file, { ms: 5 }, { where: 'gpu' })), f = feeder(me, id, file); await fetchFile(id);
  f.stop();
  assert.equal((await pc.get(`/ml-piece/${id}/0/0`)).http, 200);
  // One that is open when the stop comes, as far as the pieces that are there already let it wait, and one asked for after it.
  let part = 1, open = null;
  for (; part < file.parts && !lanes.gpu.jobs[0].asking; part++) { open = pc.get(`/ml-piece/${id}/0/${part}`); await sleep(60); }
  assert.ok(lanes.gpu.jobs[0].asking, 'one is open');
  await me.post(`/runs/${id}/stop`);
  assert.equal((await open).http, 204);
  assert.equal((await pc.get(`/ml-piece/${id}/0/${part - 1}`)).http, 204);
  assert.equal((await pc.post('/ml-progress', { runId: id, step: 1, of: 9, points: [] })).data.stop, true);
  assert.equal((await finish(id, { result: { slug: 'test-stream', stopped: 'user', scores: { test: { r2: 0.9 }, train: null }, steps: 1 } })).http, 200);
  const run = await me.ends(id);
  assert.deepEqual([run.status, !!run.modelId, run.scores.test.r2], ['stopped', true, 0.9]);
  assert.equal((await pc.get(`/ml-piece/${id}/0/0`)).http, 410);
});
test('what ended a run early stands in the list as well, and the list reads no result for it', async () => {
  const me = browser(); await on();
  for (const [stopped, status, early] of [['time', 'done', 'time'], ['memory', 'done', 'memory'], ['user', 'stopped', null], [null, 'done', null], ['<b>', 'done', null]]) {
    const { id } = await me.order(set); await fetchNext();
    assert.equal((await finish(id, { result: { slug: 'linear-regression', stopped, scores: { test: { r2: 0.9 }, train: null }, steps: 3 } })).http, 200);
    const run = await me.ends(id);
    assert.deepEqual([run.status, run.early, run.why], [status, early, null], `${stopped}`);
    // Results can have a megabyte each. One that can't even be read changes nothing in the list.
    tables().p.setResult.run({ id, result: '{', curves: null, note: null });
    const [first] = (await me.get('/runs?limit=1')).data.items;
    assert.deepEqual([first.id, first.status, first.early], [id, status, early], `${stopped}, in the list`);
  }
});
test('the PC gives a run back that was stopped in the same moment: it is stopped, and does not go on later', async () => {
  const me = browser(), file = madeFile({ rows: 20_000, size: 2500, modified: 7 }); await on();
  const { id } = await me.order(order(file, { ms: 5 }, { where: 'gpu' })), f = feeder(me, id, file); await fetchFile(id);
  assert.equal((await pc.get(`/ml-piece/${id}/0/0`)).http, 200);
  await me.post(`/runs/${id}/pause`); await me.post(`/runs/${id}/stop`);
  const back = await pc.post('/ml-keep', { runId: id, at: [0, 0], keep: { w: [1] }, release: true }); assert.equal(back.http, 200, back.buf.toString());
  assert.equal((await me.run(id)).status, 'stopped');
  f.stop();
});

test('off: nobody is let in and the server is offered; a run that waits can be moved there', async () => {
  const me = browser(); await off();
  const no = await me.post('/runs', set);
  assert.deepEqual([no.http, no.code, no.data.server], [503, 'GPU_OFF', true]);
  await on();
  const { id } = await me.order({ ...set, data: { d: 2, x: Array.from({ length: 200 }, (_, i) => i % 13), y: Array.from({ length: 100 }, (_, i) => i % 7) } });
  await off();
  const ears = me.listen(id), moved = await me.post(`/runs/${id}/move`, { where: 'server' });
  assert.deepEqual([moved.http, moved.data?.run.where], [200, 'server'], moved.text);
  const run = await me.ends(id);
  assert.deepEqual([run.status, run.where, run.data.kind], ['done', 'server', 'own']);
  await ears.done;
  assert.deepEqual(ears.of('queued').map((e) => [e.where, e.why]), [['gpu', 'new'], ['server', 'moved']]);
});

test('waiting for a card that does something else, or is off, has an end; a warm one only pauses', async () => {
  const me = browser(); await on();
  const a = await me.order(set);
  await on({ busy: 'other' });
  assert.equal((await me.get('/status')).data.gpu.busy, 'other');
  assert.equal((await pc.get('/ml-next')).data.runId, null);
  assert.deepEqual([(await me.ends(a.id, 4000)).code], ['WAITED']);
  await on({ warm: true, temperature: 82 });
  const b = await me.order(set);
  await sleep(1500);
  assert.equal((await me.run(b.id)).status, 'queued');
  await on();
  await fetchNext(); await finish(b.id);
  assert.equal((await me.ends(b.id)).status, 'done');
});

test('the PC goes away in the middle, and says itself that it was too hot or out of memory', async () => {
  const me = browser(); await on();
  // Nothing was wrong with a run that the PC drops: it begins again at its old turn, twice, whether the PC said so or not.
  const a = await me.order(set), told = me.listen(a.id), place = tables().q.runById.get({ id: a.id }).queuedAt;
  for (const says of [true, false]) {
    await fetchNext();
    if (says) assert.equal((await pc.post('/ml-failed', { runId: a.id, code: 'CLOSED', message: 'closed' })).http, 200);
    const back = await until('it stands in the line again', () => { const run = tables().q.runById.get({ id: a.id }); return run.status === 'queued' ? run : null; });
    assert.deepEqual([back.queuedAt, back.ms, back.step], [place, 0, 0]);
  }
  await fetchNext();
  assert.equal((await me.ends(a.id, 10_000)).code, 'GPU_LOST');
  assert.deepEqual([told.of('started').length, told.of('queued').map((e) => e.why)], [3, ['new', 'restart', 'restart']]);
  told.close();
  for (const [code, seen] of [['HOT', 'HOT'], ['MEMORY', 'MEMORY'], ['C:\\secret\\path', 'FAILED'], [{ a: 1 }, 'FAILED'], ['UNFIT', 'UNFIT']]) {
    const { id } = await me.order(set); await fetchNext();
    await pc.post('/ml-failed', { runId: id, code, message: 'File "C:\\x\\run.py", line 4: grey heron 4711' });
    const run = await me.ends(id);
    assert.equal(run.code, seen);
    if (seen !== 'UNFIT') assert.ok(!/grey heron|run\.py/.test(JSON.stringify(run)), JSON.stringify(run));
    tables().q.dropRunsOf.run({ owner: 'nobody' });
    await sleep(0);
  }
});

test('the PC is not silent while it waits for the numbers of its run', async () => {
  const me = browser(), { silentMs } = config.CARD; await on();
  const { id } = await me.order(set); await until('a run is called', async () => (await pc.get('/ml-next')).data?.runId === id);
  config.CARD.silentMs = 20;                                             // far less than a helper process needs to begin
  let job; try { job = await pc.get(`/ml-job/${id}`); } finally { config.CARD.silentMs = silentMs; }
  assert.equal(job.http, 200, job.buf.toString().slice(0, 200));
  await finish(id); assert.equal((await me.ends(id)).status, 'done');
});
test('the card takes more rows of a sample set than a browser can carry', async () => {
  const me = browser(); await on();
  const { id, data } = await me.order({ model: 'k-means', where: 'gpu', data: { set: 'mixture-large', rows: 1_000_000 } });
  assert.equal(data.rows, 1_000_000);
  const back = await me.post(`/runs/${id}/move`, { where: 'server' });
  assert.deepEqual([back.http >= 400, ['TOO_BIG', 'UNFIT'].includes(back.code), (await me.run(id)).where], [true, true, 'gpu'], back.text);
  await me.del(`/runs/${id}`);
  // t-SNE compares all rows with each other, there as well.
  const all = await me.post('/runs', { model: 't-sne', where: 'gpu', data: { set: 'mixture-large', rows: 60_000 } });
  assert.deepEqual([all.http, all.code], [400, 'UNFIT'], all.text); assert.match(all.message, /at most 50,000 rows/);
});
test('a PC that is too full to begin a run says so, and nobody reads that their data were wrong', async () => {
  const me = browser(); await on();
  const { id } = await me.order(set); assert.equal(await fetchNext().then((a) => a.runId ?? a), id);
  assert.equal((await pc.post('/ml-failed', { runId: id, code: 'BUSY' })).http, 200);
  const run = await me.ends(id);
  assert.deepEqual([run.status, run.code, run.error], ['failed', 'BUSY', 'The computer with the graphics card was too busy to begin this run. Try it again in a moment.']);
});

test('words from the PC that are odd do no harm', async () => {
  const me = browser(); await on();
  const { id } = await me.order(set); await fetchNext();
  for (const body of [{}, { step: 'x', of: null, points: 'none' }, { points: [null, 1, { step: 1, loss: 'NaN' }], views: [], temperature: 'hot', memory: {} }, { say: { a: { b: 1 } }, phase: 7 }]) assert.equal((await pc.post('/ml-progress', { runId: id, ...body })).http, 200, JSON.stringify(body));
  for (const body of [{ runId: id }, { runId: id, result: 'x' }]) assert.equal((await pc.post('/ml-complete', body)).http, 400);
  for (const runId of ['', 'x', null, 7, '../../x', 'a'.repeat(22)]) assert.ok([400, 410].includes((await pc.post('/ml-progress', { runId })).http), String(runId));
  assert.equal((await pc.post('/ml-keep', { runId: id, at: [0, 0], keep: {} })).http, 400);
  await finish(id, { state: 'x'.repeat(100), result: { scores: null } });
  assert.equal((await me.ends(id)).status, 'done');
});

test('files on a card that really trains: two people take turns, and the models are those of undisturbed runs', async () => {
  await off();
  const real = spawn(process.execPath, [fileURLToPath(new URL('./pc.mjs', import.meta.url)), base], { env: { ...process.env, PC_BEAT_MS: '300', PC_ASK_MS: '100' }, stdio: ['ignore', 'inherit', 'inherit'], windowsHide: true });
  try {
    await until('it is on', async () => (await browser().get('/status')).data.gpu.on);
    const people = [1, 2].map((k) => ({ me: browser(), file: madeFile({ rows: 40_000 + k * 5000, size: 2500, modified: k }) }));
    for (const p of people) { p.id = (await p.me.order(order(p.file, { ms: 25 }, { where: 'gpu' }))).id; p.f = feeder(p.me, p.id, p.file); }
    for (const p of people) { const run = await p.me.ends(p.id, 40_000); assert.deepEqual([run.status, run.code, run.where], ['done', null, 'gpu']); await same(p.me, p.id, p.file); p.run = run; }
    assert.ok(people.some((p) => p.run.pauses > 0), 'nobody gave the card back');
    const one = await people[0].me.ends((await people[0].me.order({ ...set, params: {} })).id);
    assert.equal(one.status, 'done', one.code);
    const { data } = await browser().ask('GET', '/admin/ml', undefined, vault());
    assert.ok(data.gpu.on && data.days.some((d) => d.lane === 'gpu' && d.ending === 'done'));
  } finally { real.kill('SIGKILL'); }
  assert.equal(lanes.gpu.jobs.length, 0);
});
