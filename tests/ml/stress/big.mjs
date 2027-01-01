// Files of 100 to 200 MB that are never on a disk: every block of rows is made again from the seed when it is asked for, in the sizes the page
// would send. And the same training beside the server, without a line and without a break: what the server gives has to be equal to it.
//
//   const f = bigFile({ mb: 150, format: 'csv', model: 'k-means', seed: 7 })      f.order: what goes into POST /runs; f.piece(pass, part, run) as in visitor.mjs
//   await alone(f, run)                                                            the JSON of the model and the scores it has to have
//   await aloneApart(job)                                                          the same in a thread of its own, one after the other
import crypto from 'node:crypto';
import path from 'node:path';
import zlib from 'node:zlib';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ROOT } from './stand.mjs';
import { chance, crc, pack } from './visitor.mjs';

const shared = (file) => import(pathToFileURL(path.join(ROOT, 'services/ml/shared', file)).href);
export const modelOf = async (slug) => (await shared(`models/${slug}/model.js`)).default;
const MB = 1024 * 1024, GROUP = 16;                      // a piece is 16 blocks: behind each other, or from anywhere when the model wants its rows mixed, as the page does it

/** Bytes of one number in a file, with what stands around it. "0.48213," in a CSV, {"c12":0.48213, in JSON; whole numbers from 0 to 15 are short, and small when they are packed. */
const WIDE = { csv: { real: 8.5, whole: 2.6 }, json: { real: 15, whole: 9.1 }, tsv: { real: 8.5, whole: 2.6 } };
const sum = (n, f) => { let s = 0; for (let j = 0; j < n; j++) s += f(j); return s; };

/** needs: 'number' | 'class' | 'none', what the model predicts. whole: numbers of 0 to 15 instead of real ones. */
export function bigFile({ mb = 150, format = 'csv', d = 12, needs = 'number', classes = 3, seed = 1, whole = false, label = null }) {
  const size = Math.round(mb * MB), rows = Math.floor(size / ((d + (needs === 'none' ? 0 : 1)) * WIDE[format][whole ? 'whole' : 'real']));
  const BLOCK = Math.min(65536, Math.floor((4 * MB) / (4 * (d + 1)))) >> 4, blocks = Math.ceil(rows / BLOCK), parts = Math.ceil(blocks / GROUP);
  const names = needs === 'class' ? Array.from({ length: classes }, (_, k) => `kind ${k + 1}`) : null, hasY = needs !== 'none';
  const middle = whole ? 7.5 : 0, spread = whole ? Math.sqrt(21.25) : Math.sqrt(1 / 3), low = whole ? 0 : -1, high = whole ? 15 : 1;
  // y = 2 + Σ w_j x_j + a little noise, so a model that has learned it can be told from one that has not. A class is the third of the range it falls into.
  const w = Array.from({ length: d }, (_, j) => ((j % 5) - 2) / (whole ? 5 : 1)), yMean = 2 + sum(d, (j) => w[j] * middle), ySpread = Math.sqrt(sum(d, (j) => w[j] ** 2)) * spread || 1;
  const block = (b, X, y, at) => {
    const r = chance(seed * 65537 + b * 7919), n = Math.min(BLOCK, rows - b * BLOCK);
    for (let i = 0; i < n; i++) {
      let s = 2; const o = (at + i) * d;
      for (let j = 0; j < d; j++) { const v = whole ? Math.floor(r() * 16) : Math.fround(r() * 2 - 1); X[o + j] = v; s += w[j] * v; }
      if (hasY) { s += (r() - 0.5) * 0.2; y[at + i] = names ? Math.min(classes - 1, Math.max(0, Math.floor((((s - yMean) / ySpread + 1.2) / 2.4) * classes))) : s; }
    }
    return n;
  };
  const all = (v) => Array.from({ length: d }, () => v), reach = sum(d, (j) => Math.abs(w[j])) * (high - middle);
  const info = {
    rows, parts, d, size: BLOCK * GROUP, classes: names, columns: Array.from({ length: d }, (_, j) => ({ name: `c${j + 1}`, kind: 'number' })),
    target: !hasY ? null : names ? { name: 'kind', kind: 'class', classes: names } : { name: 'answer', kind: 'number' },
    stats: { n: rows, mean: all(middle), scale: all(spread), min: all(low), max: all(high), ...(names && { classes: names.map(() => Math.round(rows / classes)) }), ...(hasY && !names && { target: { mean: yMean, scale: ySpread, min: yMean - reach - 1, max: yMean + reach + 1 } }) },
  };
  const spots = new Map();
  /** Which blocks make this piece: `mix` as the model says. run: { seed, mix } */
  const blocksFor = async (pass, part, { seed: s, mix }) => { const key = `${s}`; if (!spots.has(key)) spots.set(key, (await shared('core/stream.js')).blocksOf(blocks, GROUP)); return spots.get(key)({ pass, part, mix, seed: s }); };
  const numbers = async (pass, part, run) => {
    const list = await blocksFor(pass, part, run), X = new Float32Array(list.length * BLOCK * d), y = hasY ? new Float32Array(list.length * BLOCK) : null, spans = []; let n = 0;
    for (const b of list) { const k = block(b, X, y, n); const last = spans.at(-1); if (last && last[0] + last[1] === b * BLOCK) last[1] += k; else spans.push([b * BLOCK, k]); n += k; }
    return { X: X.subarray(0, n * d), y: y?.subarray(0, n) ?? null, n, spans };
  };
  const print = { size, modified: 1_798_000_000_000 + seed, sum: crypto.createHash('sha256').update(`big ${seed} ${rows} ${d} ${format}`).digest('hex') };
  return {
    size, rows, parts, d, seed, format, label: label ?? `${Math.round(mb)} MB ${format.toUpperCase()}`, info, numbers, weight: rows * (d + (hasY ? 1 : 0)) * 4,
    data: { file: { print, size: info.size, rows, parts, bytes: rows * (d + (hasY ? 1 : 0)) * 4, d, classes: names, columns: info.columns, target: info.target }, stats: info.stats },
    print,
    /** One piece as the page sends it: { body, sum, headers, rows }. */
    async piece(pass, part, run, { gzip = whole } = {}) {
      const { X, y, n, spans } = await numbers(pass, part, run), plain = pack({ n, d, type: 'f32', y: Boolean(y), pass, part, of: parts, ...(spans.length === 1 ? { from: spans[0][0] } : { spans }) }, X, y);
      const small = gzip ? await new Promise((done, no) => zlib.gzip(plain, { level: 1 }, (e, b) => (e ? no(e) : done(b)))) : null, packed = small && small.length < plain.length * 0.95;
      return { rows: n, plain: plain.length, body: packed ? small : plain, sum: crc(plain), headers: { 'x-piece-sum': crc(plain), ...(packed && { 'content-encoding': 'gzip' }) } };
    },
  };
}

/** save() as the server writes it down: a typed array becomes a list, with every digit. */
const plainState = (v) => (ArrayBuffer.isView(v) ? Array.from(v) : Array.isArray(v) ? v.map(plainState) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plainState(x)])) : v);
/** What this run has to give: trained here in one go, by the same code. run: what the server said (params, way, seed, passes). */
export async function alone(f, { model: slug, params, way, seed, passes }) {
  const { piecesFrom, planOf, runStream } = await shared('core/stream.js'), model = await modelOf(slug), { mix } = planOf(model, params, way, passes), t = performance.now();
  const source = piecesFrom({ info: f.info, next: async ({ pass, part }) => { const { X, y, n, spans } = await f.numbers(pass, part, { seed, mix }); return { X, y, n, spans }; } });
  const run = runStream(model, source, { params, way, seed, passes, look: false }); for await (const frame of run) void frame;
  const r = await run.result;
  return { model: crypto.createHash('sha256').update(JSON.stringify(plainState(r.save()))).digest('hex'), scores: r.scores?.test ?? null, learned: r.learned, steps: r.steps, ms: Math.round(performance.now() - t) };
}
/** A small table is learned as a whole, by core/run.js. */
async function aloneWhole({ X, y, ...words }, { model: slug, params, way, seed, look }) {
  const { runModel } = await shared('core/run.js'), t = performance.now(), run = runModel(await modelOf(slug), { data: { ...words, X: Float64Array.from(X), y: y && Float64Array.from(y) }, params, way, seed, look: !!look }); for await (const frame of run) void frame;
  const r = await run.result; return { model: crypto.createHash('sha256').update(JSON.stringify(plainState(r.save()))).digest('hex'), scores: r.scores?.test ?? null, ms: Math.round(performance.now() - t) };
}
export const hashOfState = (state) => crypto.createHash('sha256').update(JSON.stringify(state)).digest('hex');

/** The same in threads, so that whoever plays the visitors isn't held up. threads: how many at once. → { of(job), close() } */
export function beside(threads = 2) {
  const idle = [], all = [], waiting = []; let n = 0;
  const work = () => { while (waiting.length) { let w = idle.pop(); if (!w) { if (all.length >= threads) return; w = new Worker(fileURLToPath(import.meta.url), { workerData: 'alone' }); w.unref(); all.push(w); w.on('message', ({ id, ...a }) => { const one = w.mine; w.mine = null; idle.push(w); w.unref(); if (one?.id === id) (a.error ? one.no(new Error(a.error)) : one.done(a)); work(); }); w.on('error', (e) => { w.mine?.no(e); all.splice(all.indexOf(w), 1); work(); }); } const one = waiting.shift(); w.mine = one; w.ref(); w.postMessage({ id: one.id, job: one.job }); } };
  return { of: (job) => new Promise((done, no) => { n += 1; waiting.push({ id: n, job, done, no }); work(); }), close: () => { for (const w of all) w.terminate(); } };
}
if (!isMainThread && workerData === 'alone') parentPort.on('message', async ({ id, job }) => { try { parentPort.postMessage({ id, ...(await (job.table ? import('./town.mjs').then(({ smallTable }) => aloneWhole(smallTable(job.table), job.run)) : alone(bigFile(job.file), job.run))) }); } catch (e) { parentPort.postMessage({ id, error: e.stack }); } });
