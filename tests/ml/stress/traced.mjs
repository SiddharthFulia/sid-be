// What the API was doing while somebody of the rest of the website waited: for the slowest calls of hundred.mjs, from the records of probe.mjs.
//   STRESS_TRACE=1 node tests/ml/stress/hundred.mjs        prints the thirty slowest and what all slow ones together waited for
// A sample is one look a millisecond. It counts for the deepest function of the server's own code, so a question to the database counts for who asked it.
import fs from 'node:fs';
import path from 'node:path';
import { at } from './stand.mjs';

const own = (url) => url.startsWith('file:') && !/\/node_modules\/|\/tests\//.test(url);
const nameOf = (f) => `${f.url.replace(/^.*\/(?=[^/]+\/[^/]+$)/, '')}:${f.functionName || `line ${f.lineNumber + 1}`}`;

/** One record → samples in the time of the wall, each with its label: [[when, ms, label], …] */
function open(file) {
  const { offset, ready, swaps, profile: { nodes, samples, timeDeltas, startTime } } = JSON.parse(fs.readFileSync(file, 'utf8')), byId = new Map(nodes.map((n) => [n.id, n])), labels = new Map();
  for (const n of nodes) for (const c of n.children ?? []) byId.get(c).parent = n;
  const labelOf = (id) => {
    if (labels.has(id)) return labels.get(id);
    const leaf = byId.get(id), deep = []; for (let n = leaf; n; n = n.parent) deep.push(n.callFrame);
    const mine = deep.find((f) => own(f.url)), first = [...deep].reverse().find((f) => own(f.url)), bare = leaf.callFrame.functionName;
    const label = bare === '(idle)' ? 'idle' : bare === '(garbage collector)' ? 'garbage' : deep.some((f) => /\/tests\/ml\/stress\//.test(f.url)) ? 'the test itself' : mine ? `${nameOf(mine)}${first && first !== mine ? ` (from ${nameOf(first)})` : ''}` : deep.some((f) => /node_modules/.test(f.url)) ? `package ${/node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(deep.find((f) => /node_modules/.test(f.url)).url)[1]}` : bare === '(program)' ? 'outside JavaScript' : `node ${deep.find((f) => f.url)?.url.replace('node:', '') ?? bare}`;
    labels.set(id, label); return label;
  };
  let t = startTime / 1000 + offset; const times = samples.map((_, i) => (t += timeDeltas[i] / 1000));
  return { from: times[0], to: times.at(-1), times, ready, swaps, labelOf, samples };
}
const first = (list, x, of = (y) => y) => { let a = 0, b = list.length; while (a < b) { const m = (a + b) >> 1; if (of(list[m]) < x) a = m + 1; else b = m; } return a; };
/** What it did from a to b: { label: ms }. 'no core': it was ready and the system let others go first (Linux), or the recorder had no look for over 5 ms. */
function during(r, a, b) {
  const out = {}, add = (label, ms) => { if (ms > 0) out[label] = (out[label] ?? 0) + ms; };
  for (let i = Math.max(0, first(r.times, a) - 1); i < r.times.length && r.times[i] < b; i++) { const from = Math.max(a, r.times[i]), to = Math.min(b, r.times[i + 1] ?? b), ms = to - from, known = Math.min(ms, 5); add(r.labelOf(r.samples[i]), known); add('no look', ms - known); }
  const i = Math.max(0, first(r.ready, a, (x) => x[0]) - 1), j = Math.min(r.ready.length - 1, first(r.ready, b, (x) => x[0])); if (r.ready.length) add('ready without a core, up to 20 ms before and after counted in', r.ready[j][1] - r.ready[i][1]);
  return out;
}
const words = (o, n = 4) => Object.entries(o).sort((x, y) => y[1] - x[1]).slice(0, n).map(([l, ms]) => `${ms.toFixed(0)} ms ${l}`).join(', ');

/** calls: [[when, ms], …] of the neighbour. → { slowest: [text], all: text, calm: text } */
export function traced(S, calls, begun) {
  const records = fs.readdirSync(S.cwd).filter((f) => /^trace-.*\.json$/.test(f)).map((f) => open(path.join(S.cwd, f))), swaps = records.flatMap((r) => r.swaps);
  const seen = calls.filter(([t, ms]) => !swaps.some(([a, b]) => t + ms >= a - 5 && t <= b + 5)).map(([t, ms]) => { const r = records.find((x) => t >= x.from && t + ms <= x.to); return r && { t, ms, did: during(r, t, t + ms) }; }), known = seen.filter(Boolean).sort((x, y) => y.ms - x.ms);
  const sum = (list) => { const out = {}; for (const c of list) for (const [l, ms] of Object.entries(c.did)) out[l] = (out[l] ?? 0) + ms; for (const l of Object.keys(out)) out[l] /= Math.max(1, list.length); return out; }, edge = at(known.map((c) => c.ms), 0.98);
  return {
    records: records.length, calls: calls.length, known: known.length, recorder: swaps.map(([a, b]) => b - a),
    slowest: known.slice(0, 30).map((c) => `${((c.t - begun) / 1000).toFixed(2)} s: ${c.ms.toFixed(0)} ms: ${words(c.did)}`),
    slow: `the slowest 2 in 100 (${known.filter((c) => c.ms >= edge).length} calls from ${edge.toFixed(1)} ms on), in each on average: ${words(sum(known.filter((c) => c.ms >= edge)), 14)}`,
    calm: `all others, in each on average: ${Object.entries(sum(known.filter((c) => c.ms < edge))).sort((x, y) => y[1] - x[1]).slice(0, 5).map(([l, ms]) => `${ms.toFixed(2)} ms ${l}`).join(', ')}`,
  };
}
