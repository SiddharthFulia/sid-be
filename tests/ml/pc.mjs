// Pretends to be the PC with the graphics card: speaks as services/ml/README.md says and trains with the JavaScript of
// the website, so the numbers are real and nothing of PyTorch is needed.
//
//   node tests/ml/pc.mjs http://127.0.0.1:4213/api        the token stands in GPU_WORKER_TOKEN
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import zlib from 'node:zlib';
import { unpack } from '../../services/ml/pack.js';
import { plain, thin } from '../../services/ml/thin.js';

const [base] = process.argv.slice(2), token = process.env.GPU_WORKER_TOKEN, workerId = 'a-pretended-pc', shared = new URL('../../services/ml/shared/', import.meta.url);
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const ask = (method, url, body) => fetch(`${base}/gpu-worker${url}`, { method, headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, 'x-worker-id': workerId }, body: body && JSON.stringify({ workerId, ...body }) });
/** The large part as bytes, packed, behind the rest as a head. */
const withRest = (head, rest) => { const text = Buffer.from(JSON.stringify({ workerId, ...head })), start = Buffer.alloc((8 + text.length + 7) & ~7); start.write('MLP1'); start.writeUInt32LE(text.length, 4); text.copy(start, 8); return Buffer.concat([start, rest ? zlib.gzipSync(JSON.stringify(rest), { level: 1 }) : Buffer.alloc(0)]); };
const large = async (url, head, rest) => { const res = await fetch(`${base}/gpu-worker${url}`, { method: 'POST', headers: { 'content-type': 'application/octet-stream', authorization: `Bearer ${token}`, 'x-worker-id': workerId }, body: withRest(head, rest) }); return { http: res.status, ...(await res.json()).data }; };
const post = async (url, body) => { const res = await ask('POST', url, body); return { http: res.status, ...(await res.json()).data }; };
const { runModel } = await import(new URL('core/run.js', shared)), { piecesFrom, runStream } = await import(new URL('core/stream.js', shared)), { makeSet } = await import(new URL('data/server.js', shared));
const slugs = JSON.parse(fs.readFileSync(new URL('shared.json', shared))).models, test = process.env.ML_TEST_MODELS;
const where = (slug) => (slugs.includes(slug) ? new URL(`models/${slug}/model.js`, shared) : pathToFileURL(`${test}/${slug}/model.js`));
let busy = null, hot = 50;
const beat = () => post('/ml-beat', { temperature: hot, memoryFree: 18e9, memoryTotal: 24e9, busy, models: [...slugs, ...(test ? fs.readdirSync(test) : [])] }).catch(() => {});
setInterval(beat, Number(process.env.PC_BEAT_MS) || 5000);
await beat();

async function work(runId) {
  const res = await ask('GET', `/ml-job/${runId}?workerId=${workerId}`);
  if (res.status !== 200) return;
  const buf = Buffer.from(await res.arrayBuffer()), order = JSON.parse(buf.toString('utf8', 8, 8 + buf.readUInt32LE(4)));
  // Without numbers: a file, a set that is made here, or a model that needs none.
  const bare = ['file', 'none'].includes(order.data.kind) || order.data.make, { head, X, y, n, d } = bare ? { head: order, n: order.n, d: order.d } : unpack(buf, { rows: 2e7 }), { default: model } = await import(where(head.model)), base2 = { params: head.params, way: head.way, seed: head.seed };
  let stop = false, back = false, run, points = [], views = null, frames = [], last = 0, sending = Promise.resolve();
  const report = async (frame, now = false) => {
    if (frame.values) points.push({ step: frame.step, ...frame.values });
    if (frame.views) views = { ...views, ...frame.views };
    if (head.look) frames.push(plain(frame));
    if (!now && performance.now() - last < 260) return;
    last = performance.now(); hot = Math.min(75, hot + 1);
    const body = { runId, phase: frame.phase, step: frame.step, of: frame.of, say: frame.say, eq: frame.eq, put: frame.put && plain(frame.put), points: plain(points.slice(-400)), views: views && plain(views), temperature: hot, memory: 900e6, ...(frames.length > 1 && { frames }) };
    points = []; views = null; frames = [];
    const answer = await post('/ml-progress', body);
    if (answer.http === 410 || answer.stop) { stop = true; run.stop('user'); } else if (answer.giveBack) { back = true; run.pause?.(); }
  };
  const file = head.data.kind === 'file', data = file || head.data.kind === 'none' ? null : head.data.make ? makeSet(head.data.set.id, { rows: head.data.set.rows, seed: head.data.set.seed, options: { noise: head.data.set.noise } })
    : { X: Float64Array.from(X), y: y && Float64Array.from(y), n, d, classes: head.classes, columns: head.columns, target: head.target };
  const next = async ({ pass, part }) => {
    for (;;) {
      if (stop || back) return null;
      const r = await ask('GET', `/ml-piece/${runId}/${pass}/${part}?workerId=${workerId}`);
      if (r.status === 204) { const a = await post('/ml-progress', { runId, points: [] }); if (a.http === 410 || a.stop) { stop = true; run.stop('user'); } continue; }
      if (r.status !== 200) { if (r.status === 409) back = true; else stop = true; return null; }
      const p = unpack(Buffer.from(await r.arrayBuffer()));
      return { X: p.X, y: p.y, n: p.n, ...(p.head.spans ? { spans: p.head.spans } : { from: p.head.from }) };
    }
  };
  const keep = (k, release) => large('/ml-keep', { runId, at: k.at, ...(release && { release: true }) }, k);
  run = file ? runStream(model, piecesFrom({ info: { ...head.data, d, size: head.size, classes: head.classes, columns: head.columns, target: head.target }, next }), { ...base2, passes: head.data.passes, resume: head.data.resume, budget: { ms: head.budget.ms }, onKeep: (k) => { keep(k); }, keepEvery: 30_000 })
    : runModel(model, { data, ...base2, look: head.look, budget: { ms: head.budget.ms } });
  let frame = null;
  for await (frame of run) { sending = report(frame); await sending; }
  const result = await run.result;
  if (result.paused) { if (!stop) await keep(result.paused.keep, true); return; }
  if (frame) await report(frame, true);
  const test2 = result.rows?.test, answers = !file && data?.y && test2 ? Float64Array.from(test2, (i) => data.y[i]) : null;
  await large('/ml-complete', { runId, result: thin(result, answers), ms: result.ms, temperature: hot, memory: 900e6 }, result.save?.() ?? null);
}
for (;;) {
  try {
    const { runId } = await (await ask('GET', '/ml-next')).json().then((a) => a.data ?? {});
    if (!runId) { await sleep(Number(process.env.PC_ASK_MS) || 500); hot = Math.max(45, hot - 1); continue; }
    busy = 'ml'; await beat();
    await work(runId).catch((err) => { console.error('The pretended PC:', err); return post('/ml-failed', { runId, code: err.code === 'input' ? 'UNFIT' : 'FAILED', message: err.message }); });
    busy = null; await beat();
  } catch { await sleep(1000); }
}
