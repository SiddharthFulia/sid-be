// Diffusion and flow matching from files of any size. A net sees every row of a piece once, in batches. The formula keeps a fair sample of all rows.
import { say } from '../../core/fit.js';
import { examOf, fillerOf } from './exam.js';
import { makeLearner, rowsField, weightsOf } from './field.js';
import { painter } from './draw.js';

const ROWS = 2000;
const unitOf = (d, width) => 5 * weightsOf(d, width) + 60 * d + 900;          // nanoseconds to learn from one row

/**
 * make(j, rng): the empty state. mixOf(s) → (t → mix), coefs(s), see(s, x, n, mix, C, E), pair(s): as in exam.js. sample(s, x, n): noise x becomes rows
 * in 5 steps. arrows(s): { push, title } for the field. again: { half(s, rng) → { from, to } } for a way that learns its own pairs in the second half.
 */
export function piecesOf({ make, mixOf, coefs, see, pair = () => null, sample, arrows, again = null, noiseOf }) {
  const frame = ({ stats, d }) => { const mean = Float64Array.from(stats.mean), scale = Float64Array.from(stats.scale, (v) => v || 1), to = (v) => Float64Array.from(v, (q, j) => (q - mean[j]) / scale[j]); return { mean, scale, low: to(stats.min), high: to(stats.max), d }; };
  function start(c, rng) {
    const { d, params, way, columns, show } = c, S = frame(c);
    const s = make({ ...params, way, d, picture: null, most: 1, columns: columns.slice(0, 500), show: [...show], ...S, rows: way === 'rows' ? new Float64Array(0) : null }, rng), { size, rate, average } = params;
    const state = { s, S, seen: 0, loss: null, stock: null, learner: way === 'rows' ? null : makeLearner(s.guess, { d, size, rate, rounds: 1, average }), bag: way === 'rows' ? new Float64Array(bagOf(d) * d) : null, paint: null };
    if (c.look && c.sample?.n) { const { X, y, n } = c.sample, Z = scaled(X, n, S); state.paint = painter({ n, d, columns, classes: c.classes, y, show }, { Z, ...S }, null, 240); state.eye = noiseOf(240, d, rng.fork('picture')); }
    return state;
  }
  const bagOf = (d) => Math.max(2, Math.min(ROWS, Math.floor(200000 / d)));
  const scaled = (X, n, { mean, scale, d }) => { const Z = new Float64Array(n * d); for (let i = 0, p = 0; i < n; i++) for (let j = 0; j < d; j++, p++) Z[p] = (X[p] - mean[j]) / scale[j]; return Z; };
  const fieldOf = ({ s, S, bag, seen }) => { const m = Math.min(seen, bagOf(S.d)); s.rows = bag.slice(0, m * S.d); s.field = rowsField(s.rows, m, S.d); };

  return {
    passes: ({ way }) => (way === 'rows' ? [1, 1, 1] : way === 'again' ? [2, 20, 4] : [1, 20, 3]),
    exact: false,
    rows: ({ d, params, way }) => [1, way === 'rows' ? 65536 : Math.max(params.size, Math.min(65536, Math.floor(1.2e8 / unitOf(d, params.width))))],
    begin: (c) => start(c, c.rng),
    piece(state, { X, n }, c) {
      const { s, S, learner } = state, { d } = S, { size } = c.params ?? state;
      if (s.way === 'rows') {                                                  // a fair sample of all rows so far: row number k comes in with the chance cap / k
        const cap = bagOf(d), Z = scaled(X, n, S);
        for (let i = 0; i < n; i++) { const at = state.seen < cap ? state.seen : c.rng.int(state.seen + 1); state.seen++; if (at < cap) state.bag.set(Z.subarray(i * d, i * d + d), at * d); }
        if (n || state.loss === null) { fieldOf(state); state.loss = examOf({ Z: s.rows, n: s.rows.length / d, d, rng: c.rng, truth: null, mixOf: mixOf(s), coefs: coefs(s), see: (x, k, mix, C, E) => see(s, x, k, mix, C, E), ask: null }).loss(); }
        return tell(state, c, `${say(state.seen)} rows were seen, a fair sample of ${say(Math.min(state.seen, cap))} of them is kept.`);
      }
      if (!n) return tell(state, c, '');
      if (again && s.way === 'again' && !state.stock && c.step >= c.steps / 2) { learner.settle(); state.stock = again.half(s, c.rng.fork('again')); }
      const rng = c.rng, { stock } = state, Z = stock ? stock.to : scaled(X, n, S), own = learner.batch.size, batches = Math.max(1, Math.round(n / own)), order = stock ? null : rng.order(n);
      let next = 0, sum = 0;
      const fill = fillerOf({ Z, n: stock ? stock.to.length / d : n, d, size: own, rng, mixOf: mixOf(s), coefs: coefs(s), pair: stock ? null : pair(s), mate: stock?.from ?? null, pick: stock ? null : () => order[next++ % n] });
      for (let b = 0; b < batches; b++) sum += learner.step(fill, (c.step + b / batches) / c.steps).loss;
      state.loss = sum / batches;                                              // every batch is judged before the net learns from it
      return tell(state, c, `${say(c.rows + n)} rows learned. On the newest ones the net missed by ${say(state.loss)} on average, squared, before it learned from them.`);
    },
    end(state) { if (state.learner) state.learner.settle(); else fieldOf(state); return state.s; },
    keep: ({ learner, seen, loss, stock, bag, S }) => ({ seen, loss, from: stock?.from ?? null, to: stock?.to ?? null, bag: bag ? bag.slice(0, Math.min(seen, bagOf(S.d)) * S.d) : null, learner: learner?.keep() ?? null }),
    back(kept, c) {
      const state = start(c, c.rng);
      Object.assign(state, { seen: kept.seen, loss: kept.loss, stock: kept.to ? { from: kept.from, to: kept.to } : null });
      if (kept.bag) { state.bag.set(kept.bag); if (kept.seen) fieldOf(state); }
      if (kept.learner) state.learner.back(kept.learner);
      return state;
    },
  };

  function tell(state, c, words) {
    const { s, S, paint, loss, learner } = state, found = { phase: 'learn', values: { loss: loss ?? 0 } };
    if (!c.look) return found;
    Object.assign(found, { say: words || `The pass is over. The last miss was ${say(loss ?? 0)}.`, eq: s.way === 'rows' ? 'rows' : 'loss', put: s.way === 'rows' ? { n: say(state.seen) } : { L: say(loss ?? 0) } });
    if (!paint || (s.way === 'rows' && !state.seen)) return found;
    learner?.settle();
    const z = Float64Array.from(state.eye), k = z.length / S.d, { push, title } = arrows(s);
    sample(s, z, k);
    found.views = { plane: paint.plane(z, k, 1, 0, { title: 'What the model of this moment would make, in 5 steps', whole: true }), flow: paint.flow(push, title), series: paint.series(z, k, 1, 0, true) };
    return found;
  }
}
