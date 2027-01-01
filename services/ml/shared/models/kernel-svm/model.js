// Support vector machine with kernels: a straight border in a space of many more columns, which is a bent one in the columns we see.
// What is solved is the dual, one weight α for each row:  W(α) = Σ α − ½ ΣΣ α α s s K  is made large, 0 ≤ α ≤ C, Σ α s = 0.
// Sequential minimal optimisation: two weights at a time, because one alone could not move. The three ways differ in which two.
// More than two classes: one border for each pair of them, and the pairs vote.
import { standardise, take, takeRows } from '../../core/data.js';
import { columnsOf, fitTo, flowOf, say, someRows } from '../../core/fit.js';
import { pairUp, shareOf, slopeOf } from '../_svm/sure.js';

const TINY = 1e-12, ROOM = 8e7;                            // the least curvature, and the bytes that rows of the kernel matrix may take
const clip = (v, low, high) => (v < low ? low : v > high ? high : v);

/* ── Kernels ── */
/** γ as in scikit-learn's 'scale', times the setting: 1 / (columns · variance of all values). */
function kernelOf({ kernel, gamma, degree, coef0 }, Z, n, d) {
  let mean = 0, v = 0;
  for (let i = 0; i < n * d; i++) mean += Z[i] / (n * d);
  for (let i = 0; i < n * d; i++) v += (Z[i] - mean) ** 2 / (n * d);
  return { kind: kernel, g: gamma / (d * (v > TINY ? v : 1)), p: degree, r: coef0 };
}
/** k(z, row) for m rows of A into out. square: |row|² of each of them. */
function fill({ kind, g, p, r }, A, square, m, d, z, from, out) {
  let own = 0;
  for (let j = 0; j < d; j++) own += z[from + j] * z[from + j];
  for (let i = 0, q = 0; i < m; i++) {
    let s = 0;
    for (let j = 0; j < d; j++, q++) s += A[q] * z[from + j];
    out[i] = kind === 'rbf' ? Math.exp(-g * Math.max(0, square[i] + own - 2 * s)) : kind === 'linear' ? s : kind === 'sigmoid' ? Math.tanh(g * s + r) : (g * s + r) ** p;
  }
  return out;
}
const squares = (A, m, d) => { const out = new Float64Array(m); for (let i = 0, q = 0; i < m; i++) for (let j = 0; j < d; j++, q++) out[i] += A[q] * A[q]; return out; };
/** The rows of the kernel matrix, worked out when they are asked for. When the room is used up, the one that was not needed longest goes. */
function matrixOf(kernel, A, m, d) {
  const square = squares(A, m, d), kept = new Array(m).fill(null), used = new Float64Array(m), list = [], most = Math.max(2, Math.floor(ROOM / (8 * m)));
  let clock = 0;
  const row = (i) => {
    used[i] = ++clock;
    if (kept[i]) return kept[i];
    let out;
    if (list.length < most) { out = new Float64Array(m); list.push(i); } else {
      let old = 0;
      for (let q = 1; q < most; q++) if (used[list[q]] < used[list[old]]) old = q;
      out = kept[list[old]]; kept[list[old]] = null; list[old] = i;
    }
    row.made++;
    return (kept[i] = fill(kernel, A, square, m, d, A, i * d, out));
  };
  row.made = 0; row.square = square;
  return row;
}

/* ── The work on two weights ── */
/**
 * Everything for one border. F = s − Σ α s K is what is missing to s at each row, without b. At the answer every row that may still push up
 * (α can move so that f grows) has F ≤ b, and every row that may push down has F ≥ b: then no pair can make W larger.
 */
function problem(kernel, A, side, m, d, C, { tol, most, way, rng }) {
  const row = matrixOf(kernel, A, m, d), diag = new Float64Array(m), one = new Float64Array(1);
  for (let i = 0; i < m; i++) diag[i] = fill(kernel, A.subarray(i * d, i * d + d), row.square.subarray(i, i + 1), 1, d, A, i * d, one)[0];
  return { A, side, m, d, C, tol, most, way, rng, row, diag, alpha: new Float64Array(m), F: Float64Array.from(side), i: -1, j: -1, high: 1, low: -1, step: 0 };
}
/** Chooses the pair (i, j): i may push up, j may push down. False when no pair is off by more than tol. */
function pick(P) {
  const { m, side, alpha, F, C, diag, way, tol } = P;
  let i = -1, last = -1, high = -Infinity, low = Infinity;
  for (let t = 0; t < m; t++) {
    const a = alpha[t], plus = side[t] > 0;
    if ((plus ? a < C : a > 0) && F[t] > high) { high = F[t]; i = t; }
    if ((plus ? a > 0 : a < C) && F[t] < low) { low = F[t]; last = t; }
  }
  P.high = high; P.low = low;
  if (!(high - low > tol)) return false;
  let j = last;
  if (way === 'second') {                                   // the partner with which W grows most: (F_i − F_j)² / (2η)
    const K = P.row(i);
    let best = -Infinity;
    for (let t = 0; t < m; t++) {
      if (!(side[t] > 0 ? alpha[t] > 0 : alpha[t] < C) || !(F[t] < high)) continue;
      const gap = high - F[t], eta = Math.max(TINY, diag[i] + diag[t] - 2 * K[t]), gain = (gap * gap) / eta;
      if (gain > best) { best = gain; j = t; }
    }
  } else if (way === 'random') {                            // any row that is off, and any partner that fits it
    let seen = 0;
    for (let t = 0; t < m; t++) if ((side[t] > 0 ? alpha[t] < C : alpha[t] > 0) && F[t] > low + tol) seen++;
    let want = P.rng.int(seen);
    for (let t = 0; t < m; t++) if ((side[t] > 0 ? alpha[t] < C : alpha[t] > 0) && F[t] > low + tol && want-- === 0) { i = t; break; }
    seen = 0;
    for (let t = 0; t < m; t++) if ((side[t] > 0 ? alpha[t] > 0 : alpha[t] < C) && F[t] < F[i] - tol) seen++;
    want = P.rng.int(seen);
    for (let t = 0; t < m; t++) if ((side[t] > 0 ? alpha[t] > 0 : alpha[t] < C) && F[t] < F[i] - tol && want-- === 0) { j = t; break; }
  }
  P.i = i; P.j = j;
  return true;
}
/** The best step for the chosen pair, cut by the box: α_i + s_i δ and α_j − s_j δ keep Σ α s as it is. */
function move(P) {
  const { m, i, j, side, alpha, F, C, diag } = P, a = P.row(i), b = P.row(j), eta = diag[i] + diag[j] - 2 * a[j], off = F[i] - F[j];
  const free = off / Math.max(TINY, eta), left = side[i] > 0 ? C - alpha[i] : alpha[i], right = side[j] > 0 ? alpha[j] : C - alpha[j], delta = Math.min(free, left, right);
  P.was = [alpha[i], alpha[j]]; P.free = free; P.delta = delta; P.eta = eta; P.off = off;
  alpha[i] = delta === left ? (side[i] > 0 ? C : 0) : alpha[i] + side[i] * delta;
  alpha[j] = delta === right ? (side[j] > 0 ? 0 : C) : alpha[j] - side[j] * delta;
  for (let t = 0; t < m; t++) F[t] -= delta * (a[t] - b[t]);
  P.step++;
}
/** b: where the rows with 0 < α < C say it is, else the middle of what is allowed. */
function shift({ m, alpha, F, C, high, low }) {
  let sum = 0, count = 0;
  for (let t = 0; t < m; t++) if (alpha[t] > 0 && alpha[t] < C) { sum += F[t]; count++; }
  return count ? sum / count : Number.isFinite(high + low) ? (high + low) / 2 : 0;
}
/** Price J of the border as it is now, and W, which no price can be below. Both come out of α and F alone. */
function worth(P) {
  const { m, side, alpha, F, C } = P, b = shift(P);
  let square = 0, sum = 0, slack = 0, held = 0;
  for (let t = 0; t < m; t++) { if (alpha[t] > 0) { held++; sum += alpha[t]; square += alpha[t] * (1 - side[t] * F[t]); } const x = side[t] * (F[t] - b); if (x > 0) slack += x; }
  return { loss: 0.5 * square + C * slack, floor: sum - 0.5 * square, held, b, square };
}
const solve = (P) => { while (P.step < P.most && pick(P)) move(P); return P; };

/**
 * From the distances to all borders (n × pairs) to one score for each class: votes of the pairs, and between classes with equally many votes the
 * sum of the distances decides. The same as decision_function of scikit-learn. Two classes: 0 and f.
 */
function tally(f, n, pairs, k) {
  const P = pairs.length, G = new Float64Array(n * k), sum = new Float64Array(k);
  if (k === 2 && P === 1) return pairUp(f);
  for (let i = 0; i < n; i++) {
    sum.fill(0);
    for (let q = 0; q < P; q++) { const { a1, b1 } = pairs[q], v = f[i * P + q]; G[i * k + (v > 0 ? b1 : a1)]++; sum[b1] += v; sum[a1] -= v; }
    for (let c = 0; c < k; c++) G[i * k + c] += sum[c] / (3 * (Math.abs(sum[c]) + 1));
  }
  return G;
}
/** The number a of _svm/sure.js: at most 900 rows (more with many classes) in thirds, each scored by borders made from the other two. */
function sureness(kernel, Z, y, n, d, k, pairs, C, rng) {
  const size = Math.min(n, clip(300 * k, 900, 3000)), rows = size < n ? rng.some(n, size) : rng.order(n), P = pairs.length, f = new Float64Array(size * P);
  if (size < 6 || !P) return 1;
  for (let part = 0; part < 3; part++) for (let q = 0; q < P; q++) {
    const { a1, b1 } = pairs[q], train = rows.filter((r, i) => i % 3 !== part && (y[r] === a1 || y[r] === b1)), side = Int8Array.from(train, (r) => (y[r] === b1 ? 1 : -1)), up = side.reduce((s, v) => s + (v > 0 ? 1 : 0), 0);
    if (!up || up === train.length) { for (let i = part; i < size; i += 3) f[i * P + q] = up ? 1 : -1; continue; }
    const one = solve(problem(kernel, takeRows(Z, d, train), side, train.length, d, C, { tol: 1e-2, most: 20000, way: 'second' })), b = shift(one);
    const held = Int32Array.from(train.keys()).filter((i) => one.alpha[i] > 0), m = held.length, A = takeRows(one.A, d, held), square = squares(A, m, d), K = new Float64Array(m);
    for (let i = part; i < size; i += 3) { fill(kernel, A, square, m, d, Z, rows[i] * d, K); let v = b; for (let e = 0; e < m; e++) v += one.alpha[held[e]] * side[held[e]] * K[e]; f[i * P + q] = v; }
  }
  return slopeOf(tally(f, size, pairs, k), take(y, rows), size, k);
}

/* ── The trained model ── */
/** The distance (in units of the margin) of each row of X to every border: n × pairs. */
function distances({ kernel, mean, scale, d, sv, m, pairs }, X, n) {
  const P = pairs.length, out = new Float64Array(n * P), z = new Float64Array(d), K = new Float64Array(m), square = squares(sv, m, d);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < d; j++) z[j] = (X[i * d + j] - mean[j]) / scale[j];
    fill(kernel, sv, square, m, d, z, 0, K);
    for (let q = 0; q < P; q++) { const { at, coef, b } = pairs[q]; let f = b; for (let t = 0; t < at.length; t++) f += coef[t] * K[at[t]]; out[i * P + q] = f; }
  }
  return out;
}
function predict(state, X, n) {
  const { k, pairs, present } = state, out = new Float64Array(n).fill(present[0]);
  if (!pairs.length) return out;
  const G = tally(distances(state, X, n), n, pairs, k);
  for (let i = 0; i < n; i++) for (const c of present) if (G[i * k + c] > G[i * k + out[i]]) out[i] = c;
  return out;
}
function proba(state, X, n) {
  const { k, pairs, present, sure } = state, seen = new Uint8Array(k);
  for (const c of present) seen[c] = 1;
  return shareOf(pairs.length ? tally(distances(state, X, n), n, pairs, k) : new Float64Array(n * k), sure, n, k, seen);
}

/* ── Pictures ── */
/** The lines where v, given at the middle of the cells of a box, has the value `level`: a list of lists of points, longest first. */
function heightLines(v, { w, h, x0, x1, y0, y1 }, level) {
  const next = new Map(), place = new Map(), join = (a, b) => { for (const [p, q] of [[a, b], [b, a]]) { if (!next.has(p)) next.set(p, []); next.get(p).push(q); } };
  const spot = (r, q, up) => {                              // where the line crosses the edge from cell (r, q) to the right or upwards
    const key = 2 * (r * w + q) + up;
    if (!place.has(key)) { const a = v[r * w + q] - level, b = v[up ? (r + 1) * w + q : r * w + q + 1] - level, t = a / (a - b); place.set(key, [x0 + ((q + 0.5 + (up ? 0 : t)) / w) * (x1 - x0), y0 + ((r + 0.5 + (up ? t : 0)) / h) * (y1 - y0)]); }
    return key;
  };
  for (let r = 0; r + 1 < h; r++) for (let q = 0; q + 1 < w; q++) {
    const a = v[r * w + q] > level, b = v[r * w + q + 1] > level, c = v[(r + 1) * w + q + 1] > level, e = v[(r + 1) * w + q] > level, hit = [];
    if (a !== b) hit.push(spot(r, q, 0)); if (b !== c) hit.push(spot(r, q + 1, 1)); if (c !== e) hit.push(spot(r + 1, q, 0)); if (e !== a) hit.push(spot(r, q, 1));
    for (let t = 0; t + 1 < hit.length; t += 2) join(hit[t], hit[t + 1]);
  }
  const seen = new Set(), lines = [];
  const walk = (key) => { const line = []; for (let at = key; at !== undefined;) { seen.add(at); line.push(place.get(at).map((x) => Number(x.toPrecision(5)))); const to = next.get(at).find((n) => !seen.has(n)); if (to === undefined && next.get(at).includes(key) && line.length > 2) line.push(line[0]); at = to; } return line; };
  for (const [key, list] of next) if (list.length === 1 && !seen.has(key)) lines.push(walk(key));
  for (const key of next.keys()) if (!seen.has(key)) lines.push(walk(key));
  return lines.sort((a, b) => b.length - a.length);
}

function painter({ X, y, n, d, k, columns, names, target, show, S, kernel, C }) {
  const [a, b] = show, flat = d === 1, rows = someRows(n, 1200), pos = columnsOf(X, n, d, show), w = 52, h = 39, cells = w * h;
  const points = { x: Float64Array.from(rows, (r) => pos.x[r]), y: Float64Array.from(rows, (r) => (flat ? y[r] : pos.y[r])), c: Float64Array.from(rows, (r) => y[r]) };
  const box = { w, h, ...fitTo(points, { air: 0.06 }) }, placeOf = new Map(Array.from(rows, (r, i) => [r, i]));
  if (flat) { box.y0 = -0.6; box.y1 = Math.max(1, k - 1) + 0.6; }
  // the cells of the field in the scaled columns, all other columns at their mean
  const mid = S.on ? null : standardise(X, n, d).mean, G = new Float64Array(cells * d), raw = new Float64Array(cells * d), mean = S.on ? S.mean : mid;
  for (let r = 0, i = 0; r < h; r++) for (let q = 0; q < w; q++, i++) {
    for (let j = 0; j < d; j++) raw[i * d + j] = mean[j];
    if (!flat) raw[i * d + b] = box.y0 + ((r + 0.5) / h) * (box.y1 - box.y0);
    raw[i * d + a] = box.x0 + ((q + 0.5) / w) * (box.x1 - box.x0);
    for (let j = 0; j < d; j++) G[i * d + j] = (raw[i * d + j] - S.mean[j]) / S.scale[j];
  }
  const square = squares(G, cells, d), out = new Float64Array(cells), wide = [0, C, C, 0, 0].map((x, i) => [x, [0, 0, C, C, 0][i]]);
  const at = (row) => ({ x: X[row * d + a], y: flat ? y[row] : X[row * d + b] });
  return {
    first() {
      const list = Array.from(someRows(n, 44)).sort((p, q) => y[p] - y[q] || p - q), m = list.length, A = new Float64Array(m * d), K = new Float64Array(m * m);
      list.forEach((r, i) => { for (let j = 0; j < d; j++) A[i * d + j] = (X[r * d + j] - S.mean[j]) / S.scale[j]; });
      const q = squares(A, m, d);
      for (let i = 0; i < m; i++) K.set(fill(kernel, A, q, m, d, A, i * d, new Float64Array(m)), i * m);
      return {
        plane: { points, marks: [], lines: [], lit: [], axes: { x: columns[a], y: flat ? target : columns[b] }, field: { ...box, c: new Uint8Array(cells), p: new Float32Array(cells).fill(1 / Math.max(2, k)) } },
        'plane:box': { title: 'The box of the two weights', points: { x: [], y: [] }, axes: { x: 'weight α of the first row', y: 'weight α of the second row' }, lines: [{ points: wide, tone: 'quiet', label: 'the box' }] },
        matrix: { title: `The kernel between ${m} rows, sorted by class`, rows: m, cols: m, values: K, tone: kernel.kind === 'rbf' ? 'one-sided' : 'two-sided' },
        bars: { title: 'The greatest weights α', limit: C, items: [{ label: 'no row yet', value: 0 }] },
      };
    },
    /** The pictures of one border while it is made. rowsOf: the row numbers of the problem in the table. */
    border(P, rowsOf, [low, top]) {
      const f = new Float64Array(cells), done = new Float64Array(P.m), { side, alpha } = P;
      const who = (t) => `row ${rowsOf[t] + 1}`;
      return (pair = true, marked = false) => {
        for (let t = 0; t < P.m; t++) { if (alpha[t] === done[t]) continue; fill(kernel, G, square, cells, d, P.A, t * d, out); const v = (alpha[t] - done[t]) * side[t]; for (let i = 0; i < cells; i++) f[i] += v * out[i]; done[t] = alpha[t]; }
        const shiftBy = shift(P), g = Float64Array.from(f, (v) => v + shiftBy), c = Uint8Array.from(g, (v) => (v > 0 ? top : low)), p = Float32Array.from(g, (v) => 0.5 + 0.5 * Math.min(1, Math.abs(v)));
        const lines = [[1, top], [-1, low]].flatMap(([level, whose]) => heightLines(g, box, level).filter((l) => l.length > 2).slice(0, 12).map((pts, i) => ({ points: pts, tone: 'abcdefgh'[whose % 8], dash: true, ...(i ? {} : { label: `f = ${level}` }) })));
        const lit = [], order = [];
        for (let t = 0; t < P.m; t++) if (alpha[t] > 0) { order.push(t); const i = placeOf.get(rowsOf[t]); if (i !== undefined) lit.push(i); }
        const view = { plane: { field: { ...box, c, p }, lines, lit, marks: marked ? [P.i, P.j].map((t, i) => ({ ...at(rowsOf[t]), label: `${i ? 'second' : 'first'}: ${who(t)}`, tone: 'main' })) : null } };
        view.bars = { items: order.length ? order.sort((p, q) => alpha[q] - alpha[p] || p - q).slice(0, 18).map((t) => ({ label: who(t), value: alpha[t], tone: 'abcdefgh'[(side[t] > 0 ? top : low) % 8] })) : [{ label: 'no row yet', value: 0 }] };
        if (!pair) return view;
        const { i, j, was, delta, free } = P, si = side[i], sj = side[j], edge = 0.05 * C, go = (v) => [was[0] + si * v, was[1] - sj * v];
        const far = (s, v) => (s > 0 ? C + edge - v : v + edge), most = Math.min(far(si, was[0]), far(-sj, was[1])), back = Math.min(far(-si, was[0]), far(sj, was[1]));
        const marks = [{ x: was[0], y: was[1], label: 'before', tone: 'quiet' }];
        if (free > delta) { const [x, v] = go(Math.min(free, most)); marks.push({ x, y: v, label: free > most ? 'best, far outside' : 'best without the box', tone: 'bad' }); }
        marks.push({ x: alpha[i], y: alpha[j], label: 'after', tone: 'main' });
        view['plane:box'] = { lines: [{ points: wide, tone: 'quiet', label: 'the box' }, { points: [go(-back), go(most)], tone: 'main', dash: true, label: 'where the sum stays 0' }], marks };
        const K = P.row(i), { diag, F } = P, fi = F[i], fj = F[j], ai = alpha[i], aj = alpha[j];
        const slope = (u, v) => { const du = si * (u - ai), dv = sj * (v - aj), q = (fi - du * diag[i] - dv * K[j] - fj + du * K[j] + dv * diag[j]) / 2; return [si * q, -sj * q]; };
        view.flow = { title: 'The flow of the two weights', x: [0, C], y: [0, C], axes: { x: 'weight α of the first row', y: 'weight α of the second row' }, arrows: flowOf(slope, { x: [0, C], y: [0, C] }, 11, 9), at: [alpha[i], alpha[j]], paths: [{ points: [was.slice(), [alpha[i], alpha[j]]], tone: 'main', label: 'this step' }] };
        return view;
      };
    },
    whole(state) {
      const c = predict(state, raw, cells), q = proba(state, raw, cells), p = new Float32Array(cells);
      for (let i = 0; i < cells; i++) for (let t = 0; t < k; t++) p[i] = Math.max(p[i], q[i * k + t]);
      return { plane: { field: { ...box, c: Uint8Array.from(c), p }, marks: null, lit: [...state.rows].map((r) => placeOf.get(r)).filter((i) => i !== undefined), ...(k > 2 ? { lines: null } : {}) } };
    },
  };
}

/* ── The run ── */
function* train({ X, y, n, d, classes: k, names, columns, target, params, way, rng, show, look }) {
  const { C, scale: on, tol } = params, S = { ...standardise(X, n, d, on), on }, Z = S.X, kernel = kernelOf(params, Z, n, d), count = new Float64Array(k);
  for (let i = 0; i < n; i++) count[y[i]]++;
  const present = Array.from({ length: k }, (_, c) => c).filter((c) => count[c] > 0), list = [];
  for (let p = 0; p < present.length; p++) for (let q = p + 1; q < present.length; q++) list.push([present[p], present[q]]);
  const of = Math.max(1, list.length * params.steps), paint = look ? painter({ X, y, n, d, k, columns, names, target, show, S, kernel, C }) : null;
  const pairs = [], held = new Map(), sv = [];
  let total = { loss: 0, floor: 0, held: 0 }, rest = 0, step = 0, over = false;
  for (const [a, b] of list) rest += C * (count[a] + count[b]);
  const values = (now, off) => ({ loss: total.loss + rest + now.loss, floor: total.floor + now.floor, held: held.size + now.held, ...(off === undefined ? {} : { off }) });
  const pack = () => ({ kernel, mean: S.mean, scale: S.scale, d, k, present, m: sv.length, sv: takeRows(Z, d, sv), pairs: list.map(([a1, b1], q) => pairs[q] ?? { a1, b1, at: new Int32Array(0), coef: new Float64Array(0), b: 0 }), sure: 1 });
  const none = { loss: 0, floor: 0, held: 0 }, start = { phase: 'start', step: 0, of, values: values(none, 2) };
  if (look) Object.assign(start, {
    say: !list.length ? `All rows are ${names[present[0]]}. There is nothing to tell apart.` : `All ${n} weights α are 0. ${kernel.kind === 'linear' ? 'The kernel is the plain product of two rows.' : `The kernel uses γ = ${say(kernel.g)}.`}${list.length > 1 ? ` There are ${list.length} pairs of classes.` : ''}`,
    eq: kernel.kind, put: kernel.kind === 'linear' ? { d } : { gamma: say(kernel.g), ...(kernel.kind === 'poly' ? { p: kernel.p, r: kernel.r } : kernel.kind === 'sigmoid' ? { r: kernel.r } : {}) }, views: paint.first(),
  });
  if (yield start) return pack();

  const allowed = clip(Math.floor(230 / Math.max(1, list.length)), 2, 120), grow = (params.steps / 6) ** (1 / allowed);
  let late = false;
  for (let q = 0; q < list.length && !over; q++) {
    const [a1, b1] = list[q], rows = Int32Array.from({ length: n }, (_, i) => i).filter((i) => y[i] === a1 || y[i] === b1), m = rows.length;
    const A = list.length === 1 ? Z : takeRows(Z, d, rows), side = Int8Array.from(rows, (r) => (y[r] === b1 ? 1 : -1));
    const P = problem(kernel, A, side, m, d, C, { tol, most: params.steps, way, rng }), draw = look ? paint.border(P, rows, [a1, b1]) : null, whose = list.length > 1 ? `${names[a1]} against ${names[b1]}: ` : '';
    rest -= C * m;
    let next = q ? 1 : 7, work = 0, now = worth(P);
    const begin = step;
    while (P.step < P.most && pick(P)) {
      const t = P.step + 1, near = look && !q && t <= 6, due = look && (near || t >= next);
      if (near && (yield { phase: 'pick', step: begin + P.step, of, say: `${whose}rows ${rows[P.i] + 1} and ${rows[P.j] + 1} are chosen. ${way === 'random' ? 'They are' : 'The worst pair is'} off by ${say(way === 'random' ? P.F[P.i] - P.F[P.j] : P.high - P.low)}.`.replace(/^r/, 'R'), eq: way === 'second' ? 'second' : 'pick', put: way === 'second' ? { i: rows[P.i] + 1, j: rows[P.j] + 1 } : { F_i: say(P.F[P.i]), F_j: say(P.F[P.j]) }, values: values(now, P.high - P.low), views: { plane: draw(false, true).plane } })) { over = true; break; }
      const off = P.high - P.low;
      move(P);
      work += m * (way === 'second' ? 7 : 5) + (P.row.made > (P.seen ?? 0) ? 2 * m * (d + 12) : 0); P.seen = P.row.made;
      if (due) {
        next = Math.max(t + 1, Math.ceil(t * grow)); now = worth(P);
        const cut = P.free > P.delta;
        if (yield { phase: 'clip', step: begin + t, of, say: `${whose}step ${t}, rows ${rows[P.i] + 1} and ${rows[P.j] + 1}: ${cut ? `the best step is ${say(P.free)}, and the box allows ${say(P.delta)}.` : `the best step ${say(P.delta)} lies inside the box.`}`.replace(/^s/, 'S'), eq: 'clip', put: { 'F_i - F_j': say(P.off), '\\eta': say(P.eta), '\\delta': say(P.delta) }, values: values(now, off), views: draw(true, near) }) { over = true; break; }
      } else if (!look && work > 1.5e7) { work = 0; now = worth(P); if (yield { phase: 'clip', step: begin + P.step, of, values: values(now, off) }) { over = true; break; } }
    }
    step = begin + P.step;
    now = worth(P);
    const off = Number.isFinite(P.high - P.low) ? Math.max(0, P.high - P.low) : 0, at = [], coef = [];
    if (off > tol) late = true;
    let none1 = 0, free1 = 0, full1 = 0;
    for (let t = 0; t < m; t++) {
      if (P.alpha[t] > 0) { const r = rows[t]; if (!held.has(r)) { held.set(r, sv.length); sv.push(r); } at.push(held.get(r)); coef.push(P.alpha[t] * side[t]); if (P.alpha[t] >= C) full1++; else free1++; } else none1++;
    }
    total = { loss: total.loss + now.loss, floor: total.floor + now.floor };
    pairs.push({ a1, b1, at: Int32Array.from(at), coef: Float64Array.from(coef), b: now.b });
    if (over) break;
    const frame = { phase: 'check', step, of, values: values({ ...none, held: 0 }, off) };
    if (look) Object.assign(frame, { say: off > tol ? `${whose}the steps are used up. The worst pair is still off by ${say(off)}.`.replace(/^t/, 'T') : `${whose}after ${P.step} steps no pair is off by more than ${say(Math.max(off, 1e-12), 2)}. Weight 0: ${none1}, between: ${free1}, at C: ${full1}.`.replace(/^a/, 'A'), eq: 'kkt', put: { b: say(now.b), C }, views: draw(false) });
    if (yield frame) over = true;
  }
  const state = pack();
  state.sure = sureness(kernel, Z, y, n, d, k, state.pairs, C, rng.fork('sure'));
  if (over) return state;
  const frame = { phase: 'sure', step, of, values: values(none) };
  if (look) Object.assign(frame, {
    say: !list.length ? 'Every new row gets the only class there is.' : list.length > 1 ? `The ${list.length} pairs vote. ${held.size} of ${n} rows are kept as support vectors, all others are no longer needed.${late ? ' Some pairs used up their steps.' : ''}`
      : `${held.size} of ${n} rows are kept as support vectors. A row at f = 1 is ${names[1]} with ${say(100 / (1 + Math.exp(-state.sure)))} %, one on the border with 50 %.`,
    eq: list.length > 1 ? 'vote' : 'sure', put: list.length > 1 ? { k: present.length } : { a: say(state.sure) }, views: paint.whole({ ...state, rows: held.keys() }),
  });
  yield frame;
  return state;
}

export default {
  slug: 'kernel-svm',
  task: 'classification',
  needs: { y: 'class', rows: [2, 20000], features: [1, 500] },
  params: [
    { id: 'C', label: 'Price of a row inside the margin', sign: 'C', kind: 'number', min: 0.01, max: 1000, step: 0.01, def: 1, log: true, say: 'It is also the edge of the box: no row may get a weight above C.' },
    { id: 'kernel', label: 'Kernel', kind: 'choice', def: 'rbf', choices: [['rbf', 'Bell (RBF)'], ['poly', 'Polynomial'], ['sigmoid', 'Sigmoid'], ['linear', 'Linear']], say: 'How the likeness of two rows is measured.' },
    { id: 'gamma', label: 'Gamma, 1 is the usual value', sign: '\\gamma', kind: 'number', min: 0.01, max: 100, step: 0.01, def: 1, log: true, say: 'Small: every row reaches far, the border is smooth. Large: each row only speaks for its surroundings.' },
    { id: 'degree', label: 'Degree', sign: 'p', kind: 'whole', min: 1, max: 8, step: 1, def: 3, say: 'For the polynomial kernel: up to how many columns are multiplied with each other.' },
    { id: 'coef0', label: 'Added number', sign: 'r', kind: 'number', min: -2, max: 5, step: 0.1, def: 1, say: 'For the polynomial and the sigmoid kernel: how much the lower powers count.' },
    { id: 'tol', label: 'Good enough', sign: '\\varepsilon', kind: 'number', min: 1e-6, max: 0.1, step: 1e-6, def: 1e-3, log: true, say: 'Stop when no pair of rows is off by more than this.' },
    { id: 'steps', label: 'Steps at most', kind: 'whole', min: 10, max: 1000000, step: 10, def: 100000, log: true, say: 'For each pair of classes. One step changes two weights.' },
    { id: 'scale', label: 'Bring columns to one scale', kind: 'switch', def: true, say: 'Every column gets mean 0 and deviation 1 first, else the one with the greatest numbers decides alone.' },
  ],
  ways: [
    { id: 'second', label: 'The pair that gains most', say: 'The worst row, and the partner with which the dual grows most. LIBSVM does it like this.' },
    { id: 'first', label: 'The pair that is off most', say: 'The two rows that break the conditions most, whatever the step will bring.' },
    { id: 'random', label: 'Any pair that is off', say: 'Two rows by chance among those that break the conditions.' },
  ],
  where: ['browser', 'server'],
  cost({ n, d, params, classes = 2, look }) {
    const pairs = Math.max(1, (classes * (classes - 1)) / 2), m = Math.min(n, Math.ceil((2.5 * n) / classes)), steps = Math.min(params.steps, 2000 + 60 * m), kept = Math.min(m, Math.ceil(ROOM / (8 * m)));
    const rows = m <= kept ? m : 2 * steps;
    return { ops: pairs * (7 * m * steps + 2 * rows * m * (d + 14) + 1.2e8) + (look ? 4e8 + 4 * n * 2000 * (d + 14) * (classes - 1) : 0) + 10 * n * d, bytes: 8 * m * kept + 8 * n * d * 3 + 200 * n + 8e6 + 24000 * d + Math.min(1.1e7, 8 * m * m) + (look ? 1.5e7 + 2028 * 8 * 2 * d : 0) };
  },
  grads: ({ X, y, n, d, params, rng }) => {                 // what SMO climbs, as something to go down: ½ Σ Σ α α s s K − Σ α
    const Z = standardise(X, n, d).X, m = Math.min(n, 40), A = Z.subarray(0, m * d), kernel = kernelOf(params, Z, n, d), row = matrixOf(kernel, A, m, d), s = Array.from(take(y, Array.from({ length: m }, (_, i) => i)), (v) => (v > 0 ? 1 : -1));
    return [{ name: 'the dual', start: Float64Array.from({ length: m }, () => rng.next()), f: (alpha, grad) => {
      let W = 0;
      for (let i = 0; i < m; i++) { const K = row(i); let f = 0; for (let t = 0; t < m; t++) f += alpha[t] * s[t] * K[t]; grad[i] = s[i] * f - 1; W += alpha[i] * (0.5 * s[i] * f - 1); }
      return W;
    } }];
  },
  train, predict, proba,
  save: ({ kernel, mean, scale, d, k, present, m, sv, pairs, sure }) => ({ kernel: { ...kernel }, mean: [...mean], scale: [...scale], d, k, present: [...present], m, sv: Array.from(sv), pairs: pairs.map(({ a1, b1, at, coef, b }) => ({ a1, b1, at: [...at], coef: [...coef], b })), sure }),
  load: (j) => ({ ...j, mean: Float64Array.from(j.mean), scale: Float64Array.from(j.scale), sv: Float64Array.from(j.sv), pairs: j.pairs.map((p) => ({ ...p, at: Int32Array.from(p.at), coef: Float64Array.from(p.coef) })) }),
};
