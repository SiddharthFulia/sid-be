// A convolutional network: small filters walk over the picture, and the same weights are used at every place.
// Layers: convolution, ReLU, pooling, the same once more with twice as many filters, then one dense layer.
//
// What save() gives, and the order of `theta` (each part row by row, the last axis runs quickest):
//   filters of layer 1 (F × 1 × kh × kw), their fixed numbers (F), filters of layer 2 (2F × F × kh × kw), fixed numbers (2F),
//   dense weights (inputs × classes), fixed numbers (classes). PyTorch: conv.weight, conv.bias, …, linear.weight.T, linear.bias.
import { spread } from '../../core/data.js';
import { say, someRows, thin } from '../../core/fit.js';
import { makeOptimiser, schedules } from '../../core/optim.js';
import { makeRng } from '../../core/rng.js';
import { asFunction, makeNet, norm } from '../../core/nn/index.js';

const STEPS = { batch: 'gd', momentum: 'momentum', adam: 'adam' };
const RATE = { batch: 'rate', momentum: 'push', adam: 'pace' };

/** How the columns lie in the picture: [width, height]. Without a word about it 64, 81, 100 … columns are a square, others one row. */
function pictureOf(d, { picture, shape } = {}) {
  const [w, h] = picture ?? (shape ? [shape.w, shape.h] : [0, 0]), side = Math.round(Math.sqrt(d));
  if (w * h === d) return Math.min(w, h) > 1 ? [w, h] : [d, 1];
  return side * side === d && side >= 8 ? [side, side] : [d, 1];
}

/** Sizes of all layers. A picture keeps its size under the filter (a rim of zeros), a single row gets shorter. */
function plan({ w, h, classes, filters, window }) {
  const row = h === 1, next = (c, [ih, iw], n) => {
    const k = row ? [1, Math.min(window, iw)] : [window, window], pad = row ? 0 : (window - 1) / 2;
    const map = row ? [1, iw - k[1] + 1] : [ih, iw], cut = map.map((v) => Math.min(2, v)), out = map.map((v, i) => Math.floor(v / cut[i]));
    return { in: c, n, k, pad, map, cut, out, weights: n * (c * k[0] * k[1] + 1), products: map[0] * map[1] * n * c * k[0] * k[1] };
  };
  const one = next(1, [h, w], filters), two = next(filters, one.out, 2 * filters), flat = two.n * two.out[0] * two.out[1];
  return { one, two, flat, count: one.weights + two.weights + (flat + 1) * classes, products: one.products + two.products + flat * classes };
}
/** Rows that go through the net at the same time: fewer when the pictures are large. */
const partOf = ({ w, h, filters }) => Math.max(1, Math.min(512, Math.floor(2e6 / (w * h * filters))));

/** The net with its first weights. mean and scale: one number for the whole picture, or one for each column of a table. */
function build(s, rng = makeRng(1)) {
  const net = makeNet({ rng }), { one, two, flat } = plan(s), see = {};
  const c1 = net.conv(one.in, one.n, one.k, { pad: one.pad }), c2 = net.conv(two.in, two.n, two.k, { pad: two.pad }), out = net.dense(flat, s.classes);
  const pool = s.pool === 'mean' ? (a, size) => net.avgPool(a, size) : (a, size) => net.maxPool(a, size);
  const f = (x) => {                                     // `see` keeps what every layer made, until the next start()
    see.sum1 = c1(net.reshape(x, [x.shape[0], 1, s.h, s.w]));
    see.map1 = net.relu(see.sum1);
    see.sum2 = c2(pool(see.map1, one.cut));
    see.map2 = net.relu(see.sum2);
    see.out = out(net.flat(pool(see.map2, two.cut)));
    return see.out;
  };
  return { w: s.w, h: s.h, classes: s.classes, filters: s.filters, window: s.window, pool: s.pool, mean: s.mean, scale: s.scale, net, f, see, c1, c2, out };
}
/** Rows as they came, brought to the scale of the net. */
function scaled({ mean, scale }, X, from = 0, to = X.length) {
  const m = mean.length, Z = new Float64Array(to - from);
  for (let i = from, q = 0; i < to; i++, q++) Z[q] = (X[i] - mean[q % m]) / scale[q % m];
  return Z;
}
const best = (x, at, k) => { let c = 0; for (let j = 1; j < k; j++) if (x[at + j] > x[at + c]) c = j; return c; };

/** The gradient of the mean loss over the rows order[from … to), added up part after part. Gives the loss. */
function* gradient(s, Z, y, order, from, to) {
  const d = s.w * s.h, part = partOf(s), { net } = s;
  let loss = 0;
  for (let a = from; a < to; a += part) {
    const b = Math.min(to, a + part);
    net.start({ keep: a > from });
    const l = net.scale(net.crossEntropy(s.f(net.batch(Z, d, order, a, b)), net.batch(y, 1, order, a, b)), (b - a) / (to - from));
    net.backward(l);
    loss += l.item();
    yield b - a;
  }
  return loss;
}
/** Mean loss and share of right answers on some rows, without learning. */
function measure(s, Z, y, rows) {
  const d = s.w * s.h, k = s.classes;
  let loss = 0, right = 0;
  s.net.inChunks(rows.length, partOf(s), (a, b) => {
    const z = s.f(s.net.batch(Z, d, rows, a, b));
    loss += s.net.crossEntropy(z, s.net.batch(y, 1, rows, a, b)).item() * (b - a);
    for (let i = a; i < b; i++) if (best(z.data, (i - a) * k, k) === y[rows[i]]) right++;
  });
  return { loss: loss / rows.length, right: right / rows.length };
}
function proba(s, X, n) {
  const d = s.w * s.h, out = new Float64Array(n * s.classes);
  s.net.inChunks(n, partOf(s), (a, b) => out.set(s.net.softmax(s.f(s.net.rows(scaled(s, X, a * d, b * d), d, 0, b - a))).data, a * s.classes));
  return out;
}
const predict = (s, X, n) => { const P = proba(s, X, n); return Float64Array.from({ length: n }, (_, i) => best(P, i * s.classes, s.classes)); };

/**
 * Which pixels decided about one row: the slope of the lead (winning output minus the second one) by every pixel, on the scale of the net.
 * Above 0: more ink here helps the answer. Below 0: it helps the second one. Uses the gradient memory of the net.
 */
function decided(s, row) {
  const { net, classes } = s, d = s.w * s.h;
  net.start();
  const x = net.input(scaled(s, row, 0, d), [1, d], { grad: true }), z = s.f(x), first = best(z.data, 0, classes), sign = new Float64Array(classes);
  let second = first === 0 ? 1 : 0;
  for (let j = 0; j < classes; j++) if (j !== first && z.data[j] > z.data[second]) second = j;
  sign[first] = 1; sign[second] = -1;
  net.backward(net.sum(net.mul(z, net.input(sign, [1, classes]))));
  return Float64Array.from(x.grad);
}

/* ── The pictures ── */
const GREY = { zero: 128, room: 127 };
/** Numbers as grey: from 0 (black) up to the greatest one, or around a middle grey when they have a sign. */
function grey(values, signed = false) {
  let top = 1e-12;
  for (const v of values) top = Math.max(top, signed ? Math.abs(v) : v);
  return Uint8Array.from(values, (v) => Math.round(signed ? GREY.zero + (GREY.room * v) / top : (255 * Math.max(0, v)) / top));
}
function painter(s, { X, y, names }) {
  const { w, h, classes, net, see, c1 } = s, d = w * h, { one } = plan(s), [kh, kw] = one.k, [mh, mw] = one.map, size = kh * kw;
  const short = (c) => (names[c].length > 16 ? `${names[c].slice(0, 15)}…` : names[c]), few = Math.min(s.filters, 16), places = mh * mw;
  const filterNames = Array.from({ length: few }, (_, i) => `filter ${i + 1}`);
  // one cell of the map looks at these pixels; those of the rim are outside
  const under = (r, c) => { const list = []; for (let a = 0; a < kh; a++) for (let b = 0; b < kw; b++) { const u = r + a - one.pad, v = c + b - one.pad; if (u >= 0 && u < h && v >= 0 && v < w) list.push([u, v]); } return list; };
  return {
    short, under,
    picture: (row) => ({ title: `One training row: ${short(y[row])}`, rows: h, cols: w, values: Float32Array.from(X.subarray(row * d, row * d + d)), tone: 'one-sided', numbers: w <= 10, lit: null }),
    filters: () => ({ title: 'Filters of the first layer: light adds, dark takes away', w: kw, h: kh, count: few, values: grey(c1.W.data.subarray(0, few * size), true), captions: filterNames }),
    /** The first filter as a matrix: a row for each place, a column for each pixel. The same few numbers stand in every row. */
    shared() {
      if (places * d > 12000) return null;
      const values = new Float32Array(places * d);
      for (let r = 0; r < mh; r++) for (let c = 0; c < mw; c++) for (let a = 0; a < kh; a++) for (let b = 0; b < kw; b++) {
        const u = r + a - one.pad, v = c + b - one.pad;
        if (u >= 0 && u < h && v >= 0 && v < w) values[(r * mw + c) * d + u * w + v] = c1.W.data[a * kw + b];
      }
      return { title: 'Filter 1 as one large matrix: rows are places, columns are pixels', rows: places, cols: d, values, tone: 'two-sided', lit: null };
    },
    /** One row forward and back, every number copied. */
    inside(Z, row) {
      net.start();
      const loss = net.crossEntropy(s.f(net.rows(Z, d, row, row + 1)), [y[row]]);
      net.backward(loss);
      return { row, loss: loss.item(), shares: Float64Array.from(loss.aux.subarray(0, classes)), sums: see.sum1.data.slice(0, places), maps: see.map1.data.slice(0, few * places), zero: see.map1.data.reduce((t, v) => t + (v === 0 ? 1 : 0), 0), all: see.map1.size,
        error: see.sum1.grad.slice(0, places), slope: c1.W.grad.slice(0, size) };
    },
    maps: (maps) => ({ title: 'Maps of the first layer: where each filter finds its pattern', w: mw, h: mh, count: few, values: grey(maps), captions: filterNames }),
    map: (values, title) => ({ title, rows: mh, cols: mw, values: Float32Array.from(values), tone: 'two-sided', numbers: mw <= 10 }),
    why: (row) => ({ title: 'Pixels that decided: the lead grows or shrinks with more ink', rows: h, cols: w, values: Float32Array.from(decided(s, X.subarray(row * d, row * d + d))), tone: 'two-sided' }),
    shares: (P, truth) => ({ title: 'Shares of the classes for this row', limit: 1, items: Array.from({ length: Math.min(classes, 40) }, (_, c) => ({ label: short(c), value: P[c], tone: c === truth ? 'good' : 'quiet' })) }),
    /** Rows kept aside that are read wrong, at most 24. */
    wrong(Z, rows) {
      const found = [], said = [], some = rows.length > 600 ? rows.subarray(0, 600) : rows;
      net.inChunks(some.length, partOf(s), (a, b) => { const z = s.f(net.batch(Z, d, some, a, b)).data; for (let i = a; i < b && found.length < 24; i++) { const c = best(z, (i - a) * classes, classes); if (c !== y[some[i]]) { found.push(some[i]); said.push(c); } } });
      if (!found.length || h === 1) return null;
      const values = new Float64Array(found.length * d);
      found.forEach((row, i) => values.set(Z.subarray(row * d, row * d + d), i * d));
      return { title: 'Rows kept aside that are read wrong', w, h, count: found.length, values: grey(values), captions: found.map((row, i) => `${short(y[row])}, read as ${short(said[i])}`) };
    },
  };
}

/* ── Training ── */
function* train({ X, y, n, d, classes, names, params, way, rng, look, data }) {
  const [w, h] = pictureOf(d, data), { rounds } = params, table = h === 1;
  let most = Math.abs(data?.most ?? 0);
  if (!most && !table) for (let i = 0; i < X.length; i++) most = Math.max(most, Math.abs(X[i]));
  const s = build({ w, h, classes, filters: params.filters, window: Number(params.window), pool: params.pool, ...(table ? spread(X, n, d) : { mean: [0], scale: [most || 1] }) }, rng.fork('weights'));
  const { net } = s, Z = scaled(s, X), layers = plan(s);
  if (data?.start?.length === net.size) net.theta.set(data.start);   // given first weights: for the comparison with PyTorch
  const all = rng.fork('aside').order(n), cut = n >= 50 ? Math.round(n * params.aside) : 0, held = all.slice(0, cut), order = all.slice(cut), m = order.length;
  const size = Math.min(m, params.size), many = Math.ceil(m / size), total = rounds * many, rate = params[RATE[way]], go = makeOptimiser(STEPS[way], { rate }, net.size);
  const some = Int32Array.from(someRows(m, 500), (i) => order[i]), chance = rng.fork('order'), before = new Float64Array(net.size), heavy = 2.5e8 / (4 * layers.products);
  const paint = look ? painter(s, { X, y, names }) : null, keep = look ? thin(rounds, 90) : null, middle = Math.round(rounds / 2), watched = order[0];
  let step = 0, work = 0, now, checked;
  const test = () => { now = measure(s, Z, y, some); checked = cut ? measure(s, Z, y, held) : null; };
  const valuesOf = () => (checked ? { loss: now.loss, held: checked.loss, right: checked.right } : { loss: now.loss });
  const right = () => (checked ? ` Of ${cut} rows kept aside ${say(100 * checked.right)} % are read right.` : ` ${say(100 * now.right)} % of the rows are read right.`);
  const rest = (one) => ({ 'pictures:filters': paint.filters(), 'pictures:maps': paint.maps(one.maps), bars: paint.shares(one.shares, y[one.row]), 'matrix:why': paint.why(one.row), ...(cut ? { 'pictures:wrong': paint.wrong(Z, held) } : {}) });
  test();
  const first = now.loss;
  if (look) {
    const one = paint.inside(Z, watched), shared = paint.shared();
    if (yield { phase: 'start', step: 0, of: rounds, say: `${table ? `The ${d} columns are read as one row` : `The ${d} columns are a picture of ${w} × ${h}`}. ${net.size} weights start at random numbers.${right()}`, eq: 'conv', put: { k: 1 }, values: valuesOf(),
      views: { 'matrix:picture': paint.picture(watched), 'matrix:map': paint.map(new Float32Array(one.sums.length), 'Map of filter 1, not yet filled'), ...(shared ? { 'matrix:shared': shared } : {}), ...rest(one) } }) return s;
  } else if (yield { phase: 'start', step: 0, of: rounds, values: valuesOf() }) return s;

  for (let round = 1; round <= rounds; round++) {
    const close = look && (round <= 2 || round === middle), old = now.loss;
    let stop = false;
    before.set(net.theta);
    chance.shuffle(order);
    for (let from = 0; from < m && !stop; from += size) {
      const to = Math.min(m, from + size), one = close && from === 0 ? paint.inside(Z, watched) : null, walk = gradient(s, Z, y, order, from, to);
      let part = walk.next();
      for (; !part.done; part = walk.next()) {
        work += part.value;
        if (!look && work > heavy) { work = 0; if (yield { phase: 'step', step: round - 1, of: rounds, values: valuesOf() }) { stop = true; break; } }
      }
      if (stop) break;                                   // half a gradient is no gradient: this step is left out
      if (one) { const slope = Float64Array.from(s.c1.W.grad.subarray(0, 1)); for (const frame of closeUp(one, part.value, to - from, slope[0], round === 1)) if (yield { step: round - 1, of: rounds, values: valuesOf(), ...frame }) { stop = true; break; } }
      if (stop) break;
      go(net.theta, net.grad, params.fall ? schedules.cosine(step, total, rate) : rate);
      step++;
    }
    if (stop) return s;
    test();
    const lost = !(now.loss < 1e4 * (first + 1)) || !Number.isFinite(norm(net.theta)), over = lost || round === rounds;
    if (lost) { net.theta.set(before); test(); }
    if (!look) { if (over || round % Math.ceil(rounds / 100) === 0) { work = 0; if (yield { phase: over ? 'done' : 'step', step: round, of: rounds, values: valuesOf() }) return s; } if (over) return s; continue; }
    if (!close && !over && !keep(round)) continue;
    const views = { 'matrix:picture': { lit: null }, ...(paint.shared() ? { 'matrix:shared': { lit: null, ...(close || over ? paint.shared() : {}) } } : {}), ...rest(paint.inside(Z, watched)) };
    const eta = say(params.fall ? schedules.cosine(step, total, rate) : rate), frame = { phase: over ? 'done' : 'step', step: round, of: rounds, values: valuesOf(), views };
    if (lost) Object.assign(frame, { say: 'The steps are too long: the loss explodes instead of falling. The last good weights are kept. Take a smaller learning rate.', eq: way, put: { eta: rate } });
    else if (over) Object.assign(frame, { say: `After ${round} rounds and ${step} steps the mean loss is ${say(now.loss)}, from ${say(first)} at the start.${right()}`, eq: 'loss', put: { L: say(now.loss) } });
    else Object.assign(frame, { say: `Round ${round}: ${many} ${many === 1 ? 'step' : 'steps'} with ${size} rows each. The mean loss goes from ${say(old)} to ${say(now.loss)}.${right()}`, eq: way, put: { eta } });
    if (yield frame || over) return s;
  }
  return s;

  // What happens to one row before the step: the filter walks, the map is pooled, the shares, and the error on its way back.
  function* closeUp(one, loss, rows, slope, long) {
    const { k: [kh, kw], map: [mh, mw], cut: [ph, pw], out: [oh, ow] } = layers.one, sums = one.sums, filled = new Float32Array(sums.length), truth = y[one.row], top = best(one.shares, 0, classes), shared = mh * mw * d <= 12000;
    const places = [], across = Math.ceil(mw / 8), down = Math.ceil(mh / 7);
    if (long) for (let c = 0; c < mw; c += across) places.push([0, c]);
    for (let r = long ? 1 : mh - 1; r < mh; r += down) places.push([r, Math.floor(mw / 2)]);
    if (!places.some(([r, c]) => r === mh - 1 && c === mw - 1)) places.push([mh - 1, mw - 1]);
    for (const [r, c] of places) {
      const at = r * mw + c, lit = paint.under(r, c);
      for (let i = 0; i <= at; i++) filled[i] = sums[i];
      yield { phase: 'walk', say: `Filter 1 at row ${r + 1}, column ${c + 1}: ${kh * kw} products and the fixed number add up to ${say(sums[at])}.`, eq: 'conv', put: { k: 1, r: r + 1, c: c + 1, z: say(sums[at]) },
        views: { 'matrix:picture': { lit }, 'matrix:map': { ...paint.map(filled, 'Map of filter 1: the sums at every place'), lit: [[r, c]] }, ...(shared ? { 'matrix:shared': { lit: lit.map(([u, v]) => [at, u * w + v]) } } : {}) } };
    }
    yield { phase: 'pool', say: `ReLU sets ${one.zero} of ${one.all} sums to 0. Then ${ph * pw} cells become one, and each map shrinks from ${mh} × ${mw} to ${oh} × ${ow}.`, eq: s.pool === 'mean' ? 'mean' : 'pool', put: { z: say(sums[0]), a: say(Math.max(0, sums[0])) },
      views: { 'matrix:picture': { lit: null }, 'pictures:maps': paint.maps(one.maps), 'matrix:map': { lit: null }, ...(shared ? { 'matrix:shared': { lit: null } } : {}) } };
    yield { phase: 'decide', say: `The net says ${paint.short(top)} with ${say(100 * one.shares[top])} %, true is ${paint.short(truth)} with ${say(100 * one.shares[truth])} %. That costs ${say(one.loss)}. The mean over ${rows} rows is ${say(loss)}.`, eq: 'loss', put: { p: say(one.shares[truth]), L: say(one.loss) }, views: { bars: paint.shares(one.shares, truth) } };
    yield { phase: 'back', say: `The error goes back to every cell of the map. All ${mh * mw} places add to the slope of the first weight: ${say(one.slope[0])} here, ${say(slope)} as the mean of the batch.`, eq: 'slope', put: { k: 1, slope: say(one.slope[0]) }, views: { 'matrix:map': paint.map(one.error, 'What the error says about each cell of map 1') } };
  }
}

export default {
  slug: 'convolutional-network',
  task: 'classification',
  needs: { y: 'class', rows: [2, 200000], features: [2, 1024] },
  params: [
    { id: 'filters', label: 'Filters', sign: 'F', kind: 'whole', min: 1, max: 32, step: 1, def: 8, say: 'Patterns the first layer looks for. The second layer has twice as many.' },
    { id: 'window', label: 'Size of a filter', kind: 'choice', choices: [['3', '3 × 3'], ['5', '5 × 5']], def: '3', say: 'How much of the picture one filter sees at a time.' },
    { id: 'pool', label: 'Pooling', kind: 'choice', choices: [['max', 'greatest'], ['mean', 'mean']], def: 'max', say: 'What is kept of four neighbouring cells.' },
    { id: 'pace', label: 'Learning rate of Adam', sign: '\\eta', kind: 'number', min: 0.0001, max: 0.1, step: 0.0001, def: 0.005, log: true, ways: ['adam'], say: 'About how far each weight moves in one step.' },
    { id: 'push', label: 'Learning rate with momentum', sign: '\\eta', kind: 'number', min: 0.0005, max: 0.5, step: 0.0005, def: 0.05, log: true, ways: ['momentum'], say: 'Momentum makes steps about ten times as long, so this rate is smaller.' },
    { id: 'rate', label: 'Learning rate', sign: '\\eta', kind: 'number', min: 0.001, max: 2, step: 0.001, def: 0.2, log: true, ways: ['batch'], say: 'How far each step goes.' },
    { id: 'rounds', label: 'Rounds', sign: 'T', kind: 'whole', min: 1, max: 200, step: 1, def: 15, say: 'How many times all rows are seen.' },
    { id: 'size', label: 'Rows in a batch', sign: '|B|', kind: 'whole', min: 1, max: 512, step: 1, def: 32, say: 'Few rows make quick steps that shake, many rows make calm ones.' },
    { id: 'fall', label: 'Let the rate fall', kind: 'switch', def: true, say: 'The steps become shorter along a cosine, so the shaking ends.' },
    { id: 'aside', label: 'Rows kept aside', kind: 'number', min: 0, max: 0.3, step: 0.05, def: 0.1, say: 'This share of the training rows is never learned. It only tests the net after every round.' },
  ],
  ways: [
    { id: 'adam', label: 'Adam', say: 'Every weight gets a step length of its own.' },
    { id: 'momentum', label: 'Momentum', say: 'Each step keeps nine tenths of the last one.' },
    { id: 'batch', label: 'Small batches', say: 'A few random rows decide each step.' },
  ],
  where: ['browser', 'server', 'gpu'],
  cost({ n, d, params, classes = 2, look, w, h }) {
    const side = Math.round(Math.sqrt(d)), square = side * side === d && side >= 8, s = { w: w ?? (square ? side : d), h: h ?? (square ? side : 1), classes, filters: params.filters, window: Number(params.window) };
    const { products, count } = plan(s), cells = d * s.filters, rows = Math.min(partOf(s), Math.max(params.size, 64)), steps = params.rounds * Math.ceil(n / params.size);
    return { ops: params.rounds * (n + 1000) * (5 * products + 60 * cells + 400) + steps * (25 * count + 4000) + 4 * n * d + (look ? 100 * (20 * products + 40 * d * d + 2e5) : 0) + 1e6,
      bytes: 8 * (n * d + 8 * count + 9 * rows * cells * 2 + 64 * d * params.filters) + 12 * n + 5e6 + (look ? 3e7 : 0) };
  },
  grads({ X, y, n, d, classes, rng, data }) {
    const [w, h] = pictureOf(d, data), rows = Math.min(n, 12), order = Int32Array.from({ length: rows }, (_, i) => i);
    return ['max', 'mean'].map((pool) => {
      const s = build({ w, h, classes, filters: 2, window: 3, pool, ...(h === 1 ? spread(X, n, d) : { mean: [0], scale: [data?.most ?? 1] }) }, rng), Z = scaled(s, X);
      return asFunction(`mean loss, pooling by the ${pool === 'max' ? 'greatest' : 'mean'}`, s.net, () => s.net.crossEntropy(s.f(s.net.batch(Z, d, order, 0, rows)), s.net.batch(y, 1, order, 0, rows)));
    });
  },
  train,
  predict,
  proba,
  decided,
  save: ({ w, h, classes, filters, window, pool, mean, scale, net }) => ({ w, h, classes, filters, window, pool, mean: Array.from(mean), scale: Array.from(scale), theta: net.save().theta }),
  load(json) { const s = build(json); s.net.load(json); return s; },
};
