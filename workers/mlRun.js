// One training, in a process of its own: services/ml/lane.js starts it, gives it one order and ends it. It has the lowest
// priority, no secrets in its environment, and may read nothing but the files of this section.
//
//   in    { type: 'start', job }   { type: 'piece', pack }   { type: 'pause' }   { type: 'stop' }
//   out   { type: 'ready', rows, features, bytes, ms }   { type: 'progress', … }   { type: 'ask', pass, part }   { type: 'kept', at, body, final }
//         to the short orders: 'plan' { type: 'answer', … }, 'make' { type: 'begin', bytes, start }, { type: 'part', bytes } …, { type: 'end' }
//         { type: 'done', result, state, tooLarge }   { type: 'failed', code, words }
import os from 'node:os';
import zlib from 'node:zlib';
import { Worker } from 'node:worker_threads';
import { GIVES_WAY } from '../services/ml/config.js';
import { Frames } from '../services/ml/frames.js';
import { headOf, startOf, unpack } from '../services/ml/pack.js';
import { plain, thin } from '../services/ml/thin.js';

// Whoever restarts the server may send these to its children as well. The server ends this process when it is time, and it ends by itself when the server is gone.
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => {});
if (GIVES_WAY) try { os.setPriority(os.constants.priority.PRIORITY_LOW); } catch { /* then as it is */ }
const send = (message) => new Promise((done) => { process.send(message, done); });
const wide = (X) => (X instanceof Float64Array ? X : Float64Array.from(X));
const MOST_POINTS = 100;

// ── What is sent of the frames ──

/** How much of a processor this process took since it was last asked, in percent: 100 is one whole core. */
let cpu = process.cpuUsage(), cpuAt = performance.now();
function load() {
  const now = performance.now(), used = process.cpuUsage(cpu), share = now - cpuAt > 200 ? (used.user + used.system) / 10 / (now - cpuAt) : null;
  if (share !== null) { cpu = process.cpuUsage(); cpuAt = now; }
  return share;
}
/** Gathers frames and sends them a few times a second: services/ml/frames.js says in what shape. The curves get the values of all. */
class Batch {
  /** frameBytes: how large the frames of one event may be when each of them is sent, 0 when nobody watches. */
  constructor(frameBytes = 0) { Object.assign(this, { begun: performance.now(), sent: -Infinity, points: [], all: new Frames(frameBytes) }); }
  add(frame) {
    if (this.all.undoes(frame.views)) this.flush();
    this.all.add(frame);
    if (frame.values) { this.points.push({ step: frame.step, ...frame.values }); if (this.points.length >= 4 * MOST_POINTS) this.points = this.fewer(2 * MOST_POINTS); }
    const ran = performance.now() - this.begun, gap = ran < 30_000 ? 250 : ran < 120_000 ? 500 : 1000;
    if (performance.now() - this.sent >= gap) this.flush();
  }
  fewer(most) { const step = (this.points.length - 1) / (most - 1); return Array.from({ length: most }, (_, i) => this.points[Math.round(i * step)]); }
  flush(last = false) {
    const points = this.points.length > MOST_POINTS ? this.fewer(MOST_POINTS) : this.points, memory = process.memoryUsage.rss(), share = load();
    for (const part of this.all.take(last)) send({ type: 'progress', points: plain(points), ...part, memory, load: share });
    Object.assign(this, { points: [], sent: performance.now() });
  }
}

// ── What it trains on ──

async function numbers(data) {
  if (data.kind === 'none') return null;
  if (data.kind === 'set') { const { makeSet } = await import('../services/ml/shared/data/server.js'); return makeSet(data.set.id, { rows: data.set.rows ?? undefined, seed: data.set.seed ?? undefined, options: data.set.noise === null ? {} : { noise: data.set.noise } }); }
  const { n, d, X, y, head } = unpack(data.pack);
  if (data.kind === 'dataset') { const { prepare } = await import('../services/ml/shared/data/server.js'); return prepare({ n, columns: data.columns, values: X }, data.recipe ?? {}); }
  return { X: wide(X), y: y && wide(y), n, d, columns: head.columns, target: head.target ?? null, classes: head.classes ?? null };
}

// ── The training ──

let run = null, give = null, out = false, stopped = false;
const end = async (message) => { await send(message); process.disconnect(); };

async function finish(model, result, y) {
  const loss = result.values?.loss;
  if (typeof loss === 'number' && !Number.isFinite(loss)) return end({ type: 'failed', code: 'BAD_NUMBERS' });
  let state = null, tooLarge = false;
  const saved = result.save ? JSON.stringify(plainState(result.save())) : null;
  if (saved && Buffer.byteLength(saved) > job.stateBytes) tooLarge = true; else if (saved) state = zlib.gzipSync(saved);
  return end({ type: 'done', result: thin(result, y), state, tooLarge });
}
/** save() gives plain JSON. Should a typed array be left in it, it becomes a list, with every digit. */
const plainState = (v) => (ArrayBuffer.isView(v) ? Array.from(v) : Array.isArray(v) ? v.map(plainState) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, w]) => [k, plainState(w)])) : v);

async function whole(model) {
  const { runModel } = await import('../services/ml/shared/core/run.js');
  const since = performance.now(), data = await numbers(job.data), look = job.look && (data?.n ?? 0) * (data?.d ?? 0) <= job.lookCells, frames = new Batch(look ? job.frameBytes : 0);
  if (stopped) return end({ type: 'failed', code: 'FAILED' });
  await send({ type: 'ready', rows: data?.n ?? 0, features: data?.d ?? 0, bytes: (data?.X?.byteLength ?? 0) + (data?.y?.byteLength ?? 0), ms: Math.round(performance.now() - since) });
  run = runModel(model, { data, params: job.params, way: job.way, seed: job.seed, look, budget: job.budget });
  for await (const frame of run) frames.add(frame);
  frames.flush(true);
  const result = await run.result, test = result.rows?.test;
  return finish(model, result, data?.y && test?.length ? Float64Array.from(test, (i) => data.y[i]) : null);
}

async function inPieces(model) {
  const { piecesFrom, runStream } = await import('../services/ml/shared/core/stream.js');
  const { info, passes, resume } = job.data, frames = new Batch();
  const kept = (keep, final) => {
    const body = JSON.stringify(keep);
    // Too much to be written down now and then: the run goes on without, and a restart costs it more. Only a pause can't do without.
    if (Buffer.byteLength(body) > job.keepBytes) return final ? send({ type: 'failed', code: 'MEMORY' }) : undefined;
    return send({ type: 'kept', at: keep.at, body: zlib.gzipSync(body, { level: 1 }), final });
  };
  const source = piecesFrom({ info, next: async ({ pass, part }) => {
    if (out) return null;
    send({ type: 'ask', pass, part });
    const pack = await new Promise((r) => { give = r; });
    give = null;
    if (!pack) return null;
    const { X, y, n, head } = unpack(pack);
    return { X, y, n, bytes: pack.length, ...(head.spans ? { spans: head.spans } : { from: head.from }) };
  } });
  await send({ type: 'ready', rows: info.rows, features: info.d });
  run = runStream(model, source, {
    params: job.params, way: job.way, seed: job.seed, passes, budget: job.budget, look: false, onKeep: (keep) => { kept(keep, false); }, keepEvery: job.keepMs,
    resume: resume ? { at: resume.at, keep: JSON.parse(zlib.gunzipSync(resume.body)) } : null,
  });
  if (stopped) run.stop('user');
  for await (const frame of run) frames.add(frame);
  frames.flush(true);
  const result = await run.result;
  if (!result.paused) return finish(model, result, null);
  await kept(result.paused.keep, true);
  return process.disconnect();
}

// ── Short orders (services/ml/helper.js) ──

/** What a saved table looks like after its recipe, and whether the model can learn from it. */
async function plan(model) {
  const { problemWith } = await import('../services/ml/shared/core/run.js'), data = await numbers(job.data);
  return end({ type: 'answer', n: data.n, d: data.d, classes: data.classes?.length ?? 0, problem: problemWith(model, data) });
}
/** The numbers as a pack for the PC, in parts: as a whole it would be here three times, and sent a fourth time. */
async function make() {
  const { X, y, n, d, classes, columns, target } = await numbers(job.data), most = job.partBytes / 4;
  const start = startOf(headOf({ ...job.head, n, d, classes: classes ?? null, columns: columns ?? null, target: target ?? null }, 'f32', y));
  await send({ type: 'begin', bytes: start.length + (n * d + (y ? n : 0)) * 4, start });
  const part = new Float32Array(most);                                   // one for all of them: new ones would only be let go of when there are many
  for (const list of [X, ...(y ? [y] : [])]) for (let i = 0; i < list.length; i += most) { const some = list.subarray(i, i + most); part.set(some); await send({ type: 'part', bytes: new Uint8Array(part.buffer, 0, some.length * 4) }); }
  return end({ type: 'end' });
}

const NO_ROOM = /allocation failed|Invalid (typed )?array length|out of memory/i;
const codeOf = (err) => (err?.friendly || err?.code === 'input' ? 'UNFIT' : err?.code === 'memory' || NO_ROOM.test(err?.message ?? '') ? 'MEMORY' : err?.code === 'time' ? 'TIMEOUT' : err?.code === 'numbers' ? 'BAD_NUMBERS' : 'FAILED');
let job = null;
process.on('message', (message) => {
  if (message.type === 'start') {
    job = message.job;
    new Worker(new URL('./mlWatch.js', import.meta.url), { workerData: { bytes: job.memoryBytes, every: 20, until: Date.now() + job.lifeMs }, resourceLimits: { maxOldGenerationSizeMb: 16, maxYoungGenerationSizeMb: 2 } }).unref();
    (job.type === 'make' ? make() : import(job.file).then(({ default: model }) => (job.type === 'plan' ? plan(model) : job.data.kind === 'file' ? inPieces(model) : whole(model))))
      .catch((err) => { const code = codeOf(err); return end({ type: 'failed', code, words: code === 'UNFIT' ? err.message : null, ...(job.test && { why: String(err?.stack).slice(0, 2000) }) }); });
  } else if (message.type === 'piece') give?.(message.pack);
  else if (message.type === 'stop') { stopped = true; run?.stop('user'); give?.(null); } else if (message.type === 'pause') { out = true; run?.pause?.(); give?.(null); }
});
process.on('disconnect', () => process.exit());
