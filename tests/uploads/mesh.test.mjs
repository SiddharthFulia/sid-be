// A finished 3D model: the PC with the graphics card sends it, the database keeps it, and the page gets it back byte for byte.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { MB, WORKER, film, form, startStand } from './stand.mjs';

let S;
before(async () => { S = await startStand({ worker: false }); });
after(async () => { await S?.close(); });
const job = (id, status = 'processing') => S.db.prepare('INSERT INTO mesh_jobs (jobId, status, prompt, model, steps, createdAt) VALUES (?, ?, ?, ?, 32, ?)').run(id, status, 'a chair', 'shap-e', new Date().toISOString());
const finish = (id, glb, more = { elapsedMs: '5000' }) => S.send('/gpu-worker/mesh-complete-binary', form(glb ? [['glb', 'a.glb', glb, 'model/gltf-binary']] : [], { jobId: id, ...more }), { headers: WORKER });
const file = async (id, headers = {}) => { const res = await fetch(`${S.root}/api/mesh/file/${id}`, { headers: { 'accept-encoding': 'identity', ...headers } }); return { status: res.status, bytes: Buffer.from(await res.arrayBuffer()), headers: res.headers }; };

test('small and large ones come back as they were, whole and in parts', async () => {
  for (const [id, mb] of [['small', 0.001], ['middle', 0.3], ['large', 20]]) {
    job(id); const glb = film(mb), r = await finish(id, glb);
    assert.deepEqual([r.http, r.data.status, r.data.bytes, r.data.glbUrl, r.data.elapsedMs, 'glbBlob' in r.data], [200, 'completed', glb.length, `/api/mesh/file/${id}`, 5000, false]);
    const all = await file(id); assert.equal(all.status, 200); assert.ok(all.bytes.equals(glb)); assert.equal(all.headers.get('content-length'), String(glb.length));
    const part = await file(id, { range: 'bytes=100-299' }); assert.equal(part.status, 206); assert.ok(part.bytes.equals(glb.subarray(100, 300))); assert.equal(part.headers.get('content-range'), `bytes 100-299/${glb.length}`);
    assert.equal((await file(id, { range: `bytes=${glb.length}-` })).status, 416);
  }
});

test('what is missing is said, and a job that is not there gets nothing', async () => {
  job('without'); assert.deepEqual([(await finish('without', null)).http, (await finish('', film(0.01))).http, (await finish('nobody', film(0.01))).http], [400, 400, 404]);
  assert.equal((await file('without')).status, 404); assert.equal((await file('nobody')).status, 404);
  assert.equal(S.db.prepare('SELECT status FROM mesh_jobs WHERE jobId = ?').get('without').status, 'processing');
});

const message = (id) => S.db.prepare("SELECT state FROM messages WHERE queue = 'mesh' AND key = ?").get(id)?.state;
test('two models at once, and of two results for the same job only the first counts', async () => {
  const [a, b, c] = [film(8), film(8), film(2)]; job('a'); job('b');
  const both = await Promise.all([finish('a', a), finish('b', b)]); assert.deepEqual(both.map((r) => r.http), [200, 200]);
  assert.ok((await file('a')).bytes.equals(a)); assert.ok((await file('b')).bytes.equals(b));
  assert.deepEqual([message('a'), message('b')], ['finished', 'finished']);
  const late = await finish('a', c); assert.deepEqual([late.http, late.data.taken], [200, false]);
  assert.ok((await file('a')).bytes.equals(a)); assert.equal(S.db.prepare('SELECT bytes FROM mesh_jobs WHERE jobId = ?').get('a').bytes, 8 * MB);
  // Both on their way at the same moment: the thread writes one of them, whole.
  job('c'); const two = [film(8), film(8)], said = await Promise.all(two.map((m) => finish('c', m)));
  assert.deepEqual(said.map((r) => [r.http, r.data.taken]).sort((x, y) => Number(x[1]) - Number(y[1])), [[200, false], [200, true]]);
  assert.ok((await file('c')).bytes.equals(two[said.findIndex((r) => r.data.taken)])); assert.equal(message('c'), 'finished');
});

test('a job that was stopped keeps no model', async () => {
  job('over', 'cancelled'); const r = await finish('over', film(1)); assert.deepEqual([r.http, r.data.taken], [200, false]); assert.equal((await file('over')).status, 404);
});
