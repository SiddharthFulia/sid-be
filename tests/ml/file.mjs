// A large file that doesn't exist: its rows come from their number, so any piece can be made at any time.
import { bytes, sleep, sumOf } from './stand.mjs';

/** d columns, y = a line through them with a little noise. classes: then y is a class. */
export function madeFile({ rows = 40_000, d = 4, size = 5000, classes = null, modified = 1 } = {}) {
  const parts = Math.ceil(rows / size), value = (row, j) => Math.sin(row * (j + 1) * 12.9898) * 2;
  const piece = (pass, part) => {
    const from = part * size, n = Math.min(size, rows - from), X = new Float32Array(n * d), y = new Float32Array(n);
    for (let i = 0; i < n; i++) { let sum = 1; for (let j = 0; j < d; j++) { const v = value(from + i, j); X[i * d + j] = v; sum += v * (j + 1); } y[i] = classes ? (sum > 1 ? 1 : 0) : sum + value(from + i, 7) / 10; }
    return bytes({ d, pass, part, of: parts, from }, X, y);
  };
  const print = { size: rows * d * 9, modified, sum: 'ab'.repeat(32) }, same = (v) => Array(d).fill(v);
  const data = { file: { print, rows, parts, size, d, bytes: rows * (d + 1) * 4, classes, columns: Array.from({ length: d }, (_, j) => ({ name: `c${j}`, kind: 'number' })), target: classes ? { name: 'y', kind: 'class', classes } : { name: 'y', kind: 'number' } },
    stats: { n: rows, mean: same(0), scale: same(1.4), min: same(-2), max: same(2), ...(classes && { classes: [rows / 2, rows / 2] }) } };
  return { rows, d, parts, print, data, piece };
}
/** Sends what the run asks for until it ends, like the page. slow: ms before each piece. only(pass, part): whether to send it. */
export function feeder(me, id, file, { slow = 0, only = () => true, atOnce = 3, after = 0 } = {}) {
  const sent = [], out = { sent, sizes: new Map(), answers: [], stopped: false, want: [] }, going = new Set();
  const put = async ([pass, part]) => {
    const key = `${pass}/${part}`;
    going.add(key);
    try {
      if (slow) await sleep(slow);
      if (out.stopped) return;
      const body = file.piece(pass, part), a = await me.put(`/runs/${id}/pieces/${key}`, body, { headers: { 'x-piece-sum': sumOf(body) } });
      out.answers.push([key, a.http, a.code ?? null]);
      if (a.data?.taken) sent.push(key);
    } catch (err) { out.answers.push([key, 0, err.message]); } finally { going.delete(key); next(); }
  };
  const next = () => { for (const [pass, part] of out.want) { if (going.size >= atOnce || out.stopped) return; const key = `${pass}/${part}`; if (!going.has(key) && !sent.includes(key) && only(pass, part)) put([pass, part]); } };
  out.ears = me.listen(id, after, { onEvent: (e) => { if (e.type !== 'run.feed') return; for (const k of [...sent]) if (e.want.some(([p, q]) => `${p}/${q}` === k)) sent.splice(sent.indexOf(k), 1); out.want = e.want; out.most = Math.max(out.most ?? 0, e.window.bytes); next(); } });
  out.stop = () => { out.stopped = true; out.ears.close(); };
  return out;
}
