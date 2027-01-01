// A large file that doesn't exist: its rows come from their number, so any piece can be made at any time.
import assert from 'node:assert/strict';
import http from 'node:http';
import { PAGE, bytes, sleep, sumOf, unpack } from './stand.mjs';
import pieces from './models/test-pieces/model.js';
import { piecesFrom, runStream } from '../../services/ml/shared/core/stream.js';

/** d columns, y = a line through them with a little noise. classes: then y is a class. */
export function madeFile({ rows = 40_000, d = 4, size = 5000, classes = null, modified = 1, counts = false, answers = true } = {}) {
  const parts = Math.ceil(rows / size), value = (row, j) => Math.sin(row * (j + 1) * 12.9898) * 2;
  const piece = (pass, part) => {
    const from = part * size, n = Math.min(size, rows - from), X = new Float32Array(n * d), y = new Float32Array(n);
    for (let i = 0; i < n; i++) { let sum = 1; for (let j = 0; j < d; j++) { const v = value(from + i, j); X[i * d + j] = v; sum += v * (j + 1); } y[i] = classes ? (sum > 1 ? 1 : 0) : counts ? Math.round(Math.exp(sum / 8)) : sum + value(from + i, 7) / 10; }
    return bytes({ d, pass, part, of: parts, from }, X, answers ? y : null);
  };
  const print = { size: rows * d * 9, modified, sum: 'ab'.repeat(32) }, same = (v) => Array(d).fill(v);
  const data = { file: { print, rows, parts, size, d, bytes: rows * (d + 1) * 4, classes, columns: Array.from({ length: d }, (_, j) => ({ name: `c${j}`, kind: 'number' })), target: !answers ? null : classes ? { name: 'y', kind: 'class', classes } : { name: 'y', kind: 'number' } },
    stats: { n: rows, mean: same(0), scale: same(1.4), min: same(-2), max: same(2), ...(classes ? { classes: [rows / 2, rows / 2] } : answers && { target: counts ? { mean: 1.5, scale: 1.2, min: 0, max: 20 } : { mean: 1, scale: 7, min: -21, max: 21 } }) } };
  return { rows, d, parts, print, data, piece };
}
/** A line of so many bytes a second, for everything that goes over it at the same time: they come bit by bit, as from somebody's home. */
function slowLine(me, speed) {
  let free = 0;
  return (url, body, headers) => new Promise((done, fail) => {
    const req = http.request(`${me.base}/ml${url}`, { method: 'PUT', headers: { origin: PAGE, 'x-real-ip': me.from, 'x-client-key': me.key, 'x-player': '1', 'content-type': 'application/octet-stream', 'content-length': body.length, ...(me.cookie && { cookie: `sid_player=${me.cookie}` }), ...headers } }, async (res) => {
      let text = ''; for await (const part of res) text += part; let json = null; try { json = JSON.parse(text); } catch { /* not JSON */ }
      done({ http: res.statusCode, ...json });
    });
    req.once('error', fail); let at = 0; const size = Math.max(512, Math.round(speed / 20));
    const step = () => { if (req.destroyed) return; const part = body.subarray(at, at + size); at += part.length; free = Math.max(free, Date.now()) + (part.length / speed) * 1000; if (at >= body.length) { setTimeout(() => req.end(part), free - Date.now()); return; } req.write(part); setTimeout(step, free - Date.now()); };
    step();
  });
}
/** Sends what the run asks for until it ends, like the page. speed: of its line, in bytes a second. slow: ms before each piece. only(pass, part): whether to send it. */
export function feeder(me, id, file, { slow = 0, speed = 0, only = () => true, atOnce = 3, after = 0 } = {}) {
  const sent = [], out = { sent, sizes: new Map(), answers: [], stopped: false, want: [] }, going = new Set(), send = speed ? slowLine(me, speed) : (url, body, headers) => me.put(url, body, { headers });
  const put = async ([pass, part]) => {
    const key = `${pass}/${part}`;
    going.add(key);
    try {
      if (slow) await sleep(slow);
      if (out.stopped) return;
      const body = file.piece(pass, part), a = await send(`/runs/${id}/pieces/${key}`, body, { 'x-piece-sum': sumOf(body) });
      out.answers.push([key, a.http, a.code ?? null]);
      if (a.data?.taken) sent.push(key);
    } catch (err) { out.answers.push([key, 0, err.message]); } finally { going.delete(key); next(); }
  };
  const next = () => { for (const [pass, part] of out.want) { if (going.size >= atOnce || out.stopped) return; const key = `${pass}/${part}`; if (!going.has(key) && !sent.includes(key) && only(pass, part)) put([pass, part]); } };
  out.ears = me.listen(id, after, { onEvent: (e) => { if (e.type !== 'run.feed') return; for (const k of [...sent]) if (e.want.some(([p, q]) => `${p}/${q}` === k)) sent.splice(sent.indexOf(k), 1); out.want = e.want; out.most = Math.max(out.most ?? 0, e.window.bytes); next(); } });
  out.stop = () => { out.stopped = true; out.ears.close(); };
  out.next = next;
  return out;
}

/** An order for test-pieces, which notices every piece that is missing, double or too early. */
export const order = (file, params = {}, more = {}) => ({ model: 'test-pieces', params, data: file.data, seed: 11, ...more });
/** The same training without a server, without pauses. */
export async function here(file, { params = {}, seed = 11, passes, model = pieces } = {}) {
  const source = piecesFrom({ info: { ...file.data.file, stats: file.data.stats }, next: async ({ pass, part }) => { const p = unpack(file.piece(pass, part)); return { X: p.X, y: p.y, n: p.n, from: p.head.from }; } });
  const run = runStream(model, source, { params, seed, passes, budget: {}, look: false });
  for await (const _ of run) { /* to its end */ }
  const result = await run.result;
  return { state: JSON.parse(JSON.stringify(result.save())), scores: result.scores };
}
export const all = (file, passes = 2) => Array.from({ length: passes * file.parts }, (_, k) => [Math.floor(k / file.parts), k % file.parts]);
const near = (a, b) => assert.ok(Math.abs(a - b) <= 1e-5 * Math.max(1, Math.abs(b)), `${a} ${b}`);
/** Is its model exactly the one of an undisturbed training? */
export async function same(me, id, file, options) {
  const run = await me.run(id), { state } = (await me.get(`/runs/${id}/model`)).data, alone = await here(file, options);
  assert.deepEqual(state.seen, all(file, options?.passes));
  assert.deepEqual(state, alone.state);
  near(run.scores.test.rmse, alone.scores.test.rmse);
}
