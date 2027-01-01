// The largest things that are allowed: they go past the event loop in files, the PC sends them as bytes, and the short
// process that prepares a table has room for them below its own limit.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

Object.assign(process.env, { ML_GPU_ON_MS: '60000', ML_GPU_POLL_MS: '300', ML_PIECE_LATE_MS: '30000', ML_PIECE_FIRST_MS: '30000', ML_AWAY_MS: '30000', ML_GUEST_MB: '200', ML_IP_MB_PER_DAY: '1000' });
const { base, browser, bytes, close, config, lanes, tables, unpack, until, worker } = await import('./stand.mjs');
const { feeder, madeFile, order } = await import('./file.mjs');

after(close);
const pc = worker(), auth = { authorization: `Bearer ${process.env.GPU_WORKER_TOKEN}`, 'x-worker-id': 'the-pc' };
const send = async (url, head, rest, headers = auth) => {
  const text = Buffer.from(JSON.stringify({ workerId: 'the-pc', ...head })), start = Buffer.alloc((8 + text.length + 7) & ~7);
  start.write('MLP1'); start.writeUInt32LE(text.length, 4); text.copy(start, 8);
  const res = await fetch(`${base}/gpu-worker${url}`, { method: 'POST', headers: { 'content-type': 'application/octet-stream', ...headers }, body: Buffer.concat([start, rest]) });
  return { http: res.status, ...(await res.json()) };
};
const take = async (id) => { await pc.beat(); await until('it is called', async () => (await pc.get('/ml-next')).data.runId === id); const a = await pc.get(`/ml-job/${id}`); assert.equal(a.http, 200, a.buf.toString('utf8', 0, 200)); return a.buf; };
await pc.beat();
/** JSON with numbers that pack badly, like real weights. */
const numbers = (mb) => { let s = 7; return Array.from({ length: Math.round((mb * 1024 * 1024) / 20) }, () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648 + 0.1; }); };

test('a keep of 24 MB and a model of 8 MB from the PC: as bytes, and the same when they come back', async () => {
  const me = browser(), file = madeFile({ rows: 40_000 }), { id } = await me.order({ ...order(file, {}), where: 'gpu' }), f = feeder(me, id, file);
  await take(id);
  for (const part of [0, 1]) await until('a piece', async () => (await pc.get(`/ml-piece/${id}/0/${part}`)).http === 200);
  const much = JSON.stringify({ v: 'card', much: numbers(22.5) }), head = { runId: id, at: [0, 1] };
  // With the whole as JSON everybody would stand still while it is read, so it isn't taken.
  const no = await pc.post('/ml-keep', { ...head, keep: JSON.parse(much) });
  assert.deepEqual([no.http, no.code], [413, 'TOO_LARGE']);
  assert.match(no.message, /as bytes/);
  for (const [what, body, status] of [['not packed', Buffer.from(much.slice(0, 5000)), 400], ['nothing', Buffer.alloc(0), 400]]) assert.equal((await send('/ml-keep', head, body)).http, status, what);
  assert.equal((await send('/ml-keep', head, zlib.gzipSync(much), {})).http, 401);
  // Larger than it may be: the run goes on without it.
  assert.equal((await send('/ml-keep', head, zlib.gzipSync(Buffer.alloc(40e6)))).http, 200);
  assert.equal(tables().p.keep.get({ id }), undefined);
  // Given back with it, and fetched again: the same, digit for digit, in its place in the order.
  const given = await send('/ml-keep', { ...head, release: true }, zlib.gzipSync(much, { level: 1 }));
  assert.equal(given.http, 200, given.message);
  await until('it waits again', async () => (await me.run(id)).status !== 'running');
  const again = await take(id), job = JSON.parse(again.subarray(8, 8 + again.readUInt32LE(4)));
  assert.deepEqual([again.toString('latin1', 0, 4), again.length % 8], ['MLP1', 0]);
  assert.deepEqual([job.runId, job.data.resume.at, job.data.rows, job.budget.ms > 0], [id, [0, 1], 40_000, true]);
  assert.equal(JSON.stringify(job.data.resume.keep), much);
  const state = { much: numbers(7.8) };
  assert.equal((await send('/ml-complete', { runId: id, result: { scores: { test: { rmse: 1 } }, values: { loss: 1 }, steps: 1 } }, zlib.gzipSync(JSON.stringify(state)))).http, 200);
  assert.equal((await me.ends(id)).status, 'done');
  assert.deepEqual((await me.get(`/runs/${id}/model`)).data.state, state);
  f.stop();
});
test('a small one may come either way, and a run without a model ends as well', async () => {
  const me = browser(), result = { scores: { test: { r2: 0.9 } }, values: { loss: 0.1 }, steps: 3 }, set = { model: 'linear-regression', where: 'gpu', data: { set: 'line', rows: 200 } };
  for (const one of [...Object.values(lanes)]) if (one.working) { await pc.post('/ml-failed', { runId: one.working.run.id, code: 'FAILED' }); await until('free', () => !one.working); }
  const state = { w: [1, 2], much: numbers(7) };
  for (const [how, kept] of [[(runId) => pc.post('/ml-complete', { runId, result, state: { w: [1, 2] } }), { w: [1, 2] }], [(runId) => send('/ml-complete', { runId, result }, zlib.gzipSync(JSON.stringify(state))), state], [(runId) => send('/ml-complete', { runId, result }, Buffer.alloc(0)), null]]) {
    const { id } = await me.order(set);
    await take(id);
    const a = await how(id);
    assert.deepEqual([a.http, a.data], [200, { ok: true }], a.message);
    const run = await me.ends(id), model = await me.get(`/runs/${id}/model`);
    assert.deepEqual([run.status, model.http, model.data?.state ?? null], ['done', kept ? 200 : 409, kept]);
    if (kept) assert.deepEqual([model.data.id, model.data.runId], [run.modelId, id]);
  }
});
test('the largest table goes through its recipe for the card, below the limit of that process', async () => {
  const me = browser(), n = 200_000, d = 40, X = Uint8Array.from({ length: n * d }, (_, i) => (i * 31) % 251), columns = Array.from({ length: d }, (_, j) => ({ name: `column ${j}`, kind: 'number' }));
  assert.ok(config.HELPER.memoryBytes <= 200 * config.MB);
  const a = await me.post('/datasets', bytes({ columns, name: 'The largest', type: 'u8', recipe: { target: 'column 39' } }, X));
  assert.equal(a.http, 201, a.text);
  const { id } = await me.order({ model: 'linear-regression', where: 'gpu', data: { dataset: a.data.dataset.id } }), job = unpack(await take(id), { headBytes: 1e6, rows: n });
  assert.deepEqual([job.n, job.d, job.y.length, job.X.length], [n, d - 1, n, n * (d - 1)]);
  for (const i of [0, 77_777, n - 1]) { assert.equal(job.X[i * (d - 1) + 5], X[i * d + 5]); assert.equal(job.y[i], X[i * d + 39]); }
  await pc.post('/ml-failed', { runId: id, code: 'FAILED' });
  await me.del(`/datasets/${a.data.dataset.id}`);
  await until('nothing of it is left', () => ['rows', 'inputs', 'keeps'].every((kind) => { const at = path.join(config.DATA_DIR, kind); return !fs.existsSync(at) || !fs.readdirSync(at).length; }));
});
