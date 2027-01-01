// Matrix factorisation: a table of ratings with many holes is taken apart into a short list of numbers for every person and one for
// every film. Their product fills the holes. Three ways to the same goal: one rating at a time, one side at a time, all at once.
import { dot, eigSym, solveSpd } from '../../core/linalg.js';
import { schedules } from '../../core/optim.js';
import { flowOf, say, someRows, thin } from '../../core/fit.js';

// The six films a visitor can rate. In other data the i-th setting stands for the thing with the i-th most ratings.
const YOURS = ['Steel Monsoon', 'The Long Chase', 'Letters from Porto', 'Two Umbrellas', 'Storm and Silk', 'Number Theory'];

/* ── The ratings ── */
/** Every different value of a column becomes a place 0, 1, 2 …: { ids, at }. */
function placesOf(X, n, d, j) {
  const ids = Float64Array.from(new Set(Array.from({ length: n }, (_, r) => X[r * d + j]))).sort();
  return { ids, at: new Map(Array.from(ids, (v, i) => [v, i])) };
}
/** Which ratings belong to each person (or film): rows[start[g]] … rows[start[g + 1] − 1]. */
function groupsOf(list, n, size) {
  const start = new Int32Array(size + 1), rows = new Int32Array(n);
  for (let r = 0; r < n; r++) start[list[r] + 1]++;
  for (let g = 0; g < size; g++) start[g + 1] += start[g];
  const next = start.slice(0, size);
  for (let r = 0; r < n; r++) rows[next[list[r]]++] = r;
  return { start, rows, count: (g) => start[g + 1] - start[g] };
}
function tableOf(X, y, n, d) {
  const people = placesOf(X, n, d, 0), films = placesOf(X, n, d, 1), u = new Int32Array(n), i = new Int32Array(n), v = new Float64Array(n);
  let mu = 0, low = Infinity, high = -Infinity;
  for (let r = 0; r < n; r++) { u[r] = people.at.get(X[r * d]); i[r] = films.at.get(X[r * d + 1]); mu += y[r] / n; if (y[r] < low) low = y[r]; if (y[r] > high) high = y[r]; }
  for (let r = 0; r < n; r++) v[r] = y[r] - mu;
  return { n, U: people.ids.length, I: films.ids.length, u, i, v, mu, low, high, ids: [people.ids, films.ids], people, films };
}

/* ── The model: P (people × k), Q (films × k), and an own level for everybody, b and c ── */
const blank = (U, I, k) => ({ U, I, k, P: new Float64Array(U * k), Q: new Float64Array(I * k), b: new Float64Array(U), c: new Float64Array(I) });
const copyInto = (to, from) => { to.P.set(from.P); to.Q.set(from.Q); to.b.set(from.b); to.c.set(from.c); return to; };
const copyOf = (m) => copyInto(blank(m.U, m.I, m.k), m);

/** Mean over the ratings of ½[e² + λ(b² + c² + |p|² + |q|²)], the root mean square error, and if wanted the slope of the SUM in `grad`. */
function lossOf(T, m, lambda, grad = null, level = true) {
  const { n, u, i, v } = T, { k, P, Q, b, c } = m;
  let sum = 0, squares = 0;
  if (grad) { grad.P.fill(0); grad.Q.fill(0); grad.b.fill(0); grad.c.fill(0); }
  for (let r = 0; r < n; r++) {
    const a = u[r], f = i[r], p = a * k, q = f * k;
    let e = v[r] - b[a] - c[f], size = b[a] * b[a] + c[f] * c[f];
    for (let j = 0; j < k; j++) { const x = P[p + j], z = Q[q + j]; e -= x * z; size += x * x + z * z; }
    squares += e * e; sum += e * e + lambda * size;
    if (!grad) continue;
    if (level) { grad.b[a] += lambda * b[a] - e; grad.c[f] += lambda * c[f] - e; }
    for (let j = 0; j < k; j++) { const x = P[p + j], z = Q[q + j]; grad.P[p + j] += lambda * x - e * z; grad.Q[q + j] += lambda * z - e * x; }
  }
  return { loss: sum / (2 * n), error: Math.sqrt(squares / n) };
}

/** The best list and level for one person while all films stand still: a small system of equations. others(r) is the film of rating r. */
function solveOne({ k, lambda, level }, count, other, value, Q, c) {
  const s = k + (level ? 1 : 0), A = new Float64Array(s * s), t = new Float64Array(s), z = new Float64Array(s);
  for (let r = 0; r < count; r++) {
    const f = other(r), e = value(r) - c[f], q = f * k;
    for (let j = 0; j < k; j++) z[j] = Q[q + j];
    if (level) z[k] = 1;
    for (let a = 0; a < s; a++) { t[a] += e * z[a]; for (let g = 0; g <= a; g++) A[a * s + g] += z[a] * z[g]; }
  }
  for (let a = 0; a < s; a++) { A[a * s + a] += lambda * count; for (let g = 0; g < a; g++) A[g * s + a] = A[a * s + g]; }
  return solveSpd(A, t, s);
}
/** One half of a round of alternating least squares: new lists for the members `from` to `to` of one side. */
function solveSide(T, set, side, mine, mineLevel, Q, c, from, to) {
  const { k, level } = set, other = side === T.byPerson ? T.i : T.u;
  for (let g = from; g < to; g++) {
    const at = side.start[g], x = solveOne(set, side.count(g), (r) => other[side.rows[at + r]], (r) => T.v[side.rows[at + r]], Q, c);
    for (let j = 0; j < k; j++) mine[g * k + j] = x[j];
    if (level) mineLevel[g] = x[k];
  }
}

const square = (A, n, k) => { const G = new Float64Array(k * k); for (let r = 0; r < n; r++) for (let a = 0; a < k; a++) for (let b = 0; b <= a; b++) G[a * k + b] += A[r * k + a] * A[r * k + b]; for (let a = 0; a < k; a++) for (let b = 0; b < a; b++) G[b * k + a] = G[a * k + b]; return G; };
/** How much each taste does: the singular values of P·Qᵀ, from two tables of k × k. */
function strengths({ P, Q, U, I, k }) {
  const { values, vectors: V } = eigSym(square(P, U, k), k), G = square(Q, I, k), B = new Float64Array(k * k);
  const root = Array.from(values, (x) => Math.sqrt(Math.max(0, x)));
  for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) { let s = 0; for (let x = 0; x < k; x++) for (let y = 0; y < k; y++) s += V[a * k + x] * G[x * k + y] * V[b * k + y]; B[a * k + b] = s * root[a] * root[b]; }
  return Array.from(eigSym(B, k).values, (x) => Math.sqrt(Math.max(0, x)));
}
/** Turns both tables so that the first direction holds the most. Only a turn: no product and no length changes. */
function turned(m) {
  const { P, Q, U, I, k } = m, G = square(P, U, k), H = square(Q, I, k);
  for (let j = 0; j < k * k; j++) G[j] += H[j];
  const V = eigSym(G, k).vectors.slice(), out = { ...m, P: new Float64Array(U * k), Q: new Float64Array(I * k) };
  const by = (A, n, to) => { for (let r = 0; r < n; r++) for (let a = 0; a < k; a++) { let s = 0; for (let j = 0; j < k; j++) s += A[r * k + j] * V[a * k + j]; to[r * k + a] = s; } };
  by(Q, I, out.Q);
  for (let a = 0; a < k; a++) { let far = 0; for (let f = 0; f < I; f++) if (Math.abs(out.Q[f * k + a]) > Math.abs(far) + 1e-9) far = out.Q[f * k + a]; if (far < 0) for (let j = 0; j < k; j++) V[a * k + j] *= -1; }
  by(Q, I, out.Q); by(P, U, out.P);
  return { m: out, V };
}

const inside = (v, low, high) => Math.min(high, Math.max(low, v));
const guess = ({ m, mu, low, high }, a, f) => inside(mu + (a < 0 ? 0 : m.b[a]) + (f < 0 ? 0 : m.c[f]) + (a < 0 || f < 0 ? 0 : dotAt(m, a, f)), low, high);
const dotAt = ({ P, Q, k }, a, f) => { let s = 0; for (let j = 0, p = a * k, q = f * k; j < k; j++) s += P[p + j] * Q[q + j]; return s; };

/** A new person: the films (places in the state) and the stars given. Gives { level, tastes, all: the guess for every film }. */
export function foldIn(state, films, stars) {
  const { m, mu, lambda, level, low, high } = state, { k, I } = m;
  const x = films.length ? solveOne({ k, lambda, level }, films.length, (r) => films[r], (r) => stars[r] - mu, m.Q, m.c) : new Float64Array(k + 1);
  const own = level ? x[k] : 0, all = Float64Array.from({ length: I }, (_, f) => inside(mu + own + m.c[f] + dot(x, m.Q.subarray(f * k, f * k + k), k), low, high));
  return { level: own, tastes: x.slice(0, k), all };
}

/* ── The pictures ── */
function painter({ T, set, data, columns, target, watch, rng }) {
  const { U, I } = T, { k } = set, [who, what] = columns;
  const short = (t) => (t.length > 26 ? `${t.slice(0, 25)}…` : t), called = (j, v) => data?.columns?.[j]?.classes?.[v] ?? `${columns[j]} ${say(v, 4)}`;
  const person = (a) => short(called(0, T.ids[0][a])), film = (f) => short(called(1, T.ids[1][f]));
  const most = (side, size, want) => Int32Array.from({ length: size }, (_, g) => g).sort((a, b) => side.count(b) - side.count(a) || a - b).slice(0, want);
  const rows = most(T.byPerson, U, 60).sort(), cols = most(T.byFilm, I, 40).sort();
  const row = new Map(Array.from(rows, (a, r) => [a, r])), col = new Map(Array.from(cols, (f, c) => [f, c]));
  let spread = 0;
  for (let r = 0; r < T.n; r++) spread += (T.v[r] * T.v[r]) / T.n;
  const wide = 2.6 * Math.max(1e-3, spread) ** 0.25, x = [-wide, wide], y = [-wide, wide], clip = (v) => inside(v, -wide, wide);
  const people = someRows(U, 600), films = someRows(I, 600);
  const second = (A, own, g) => (k > 1 ? A[g * k + 1] : own[g]), axes = k > 1 ? { x: 'taste 1', y: 'taste 2' } : { x: 'taste 1', y: 'own level' };
  // the six films that can be rated
  const byCount = most(T.byFilm, I, 6), names = new Map(Array.from({ length: I }, (_, f) => [called(1, T.ids[1][f]), f])), named = YOURS.some((t) => names.has(t));
  const yours = YOURS.map((t, j) => (named ? names.get(t) : byCount[j]) ?? -1);
  const mine = T.byPerson, seen = new Set(Array.from({ length: mine.count(watch) }, (_, r) => T.i[mine.rows[mine.start[watch] + r]]));
  const past = [], strong = { x: [], y: Array.from({ length: Math.min(k, 8) }, () => []) };
  const TONES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

  const view = {
    person, film, yours, axes,
    at: (a, f) => (row.has(a) && col.has(f) ? [[row.get(a), col.get(f)]] : null),
    known(order = { rows, cols }) {
      const values = new Float32Array(order.rows.length * order.cols.length), r2 = new Map(Array.from(order.rows, (a, r) => [a, r])), c2 = new Map(Array.from(order.cols, (f, c) => [f, c]));
      for (let r = 0; r < T.n; r++) { const a = r2.get(T.u[r]), f = c2.get(T.i[r]); if (a !== undefined && f !== undefined) values[a * order.cols.length + f] = T.v[r] + T.mu; }
      return { rows: order.rows.length, cols: order.cols.length, values, tone: 'one-sided', rowNames: Array.from(order.rows, person), colNames: Array.from(order.cols, film) };
    },
    table(state, order = { rows, cols }) {
      const values = new Float32Array(order.rows.length * order.cols.length);
      order.rows.forEach((a, r) => order.cols.forEach((f, c) => { values[r * order.cols.length + c] = guess(state, a, f); }));
      return { rows: order.rows.length, cols: order.cols.length, values, tone: 'one-sided', rowNames: Array.from(order.rows, person), colNames: Array.from(order.cols, film) };
    },
    /** rows and columns in the order of the first taste: then the pattern can be seen */
    sorted: (m) => ({ rows: rows.slice().sort((a, b) => m.P[b * k] - m.P[a * k] || a - b), cols: cols.slice().sort((a, b) => m.Q[b * k] - m.Q[a * k] || a - b) }),
    plane(m, whole = false, you = null) {
      const at = (A, own, g) => [clip(A[g * k]), clip(second(A, own, g))], px = new Float32Array(people.length + films.length), py = new Float32Array(px.length);
      people.forEach((a, r) => { [px[r], py[r]] = at(m.P, m.b, a); });
      films.forEach((f, r) => { [px[people.length + r], py[people.length + r]] = at(m.Q, m.c, f); });
      const marks = yours.filter((f) => f >= 0).map((f) => { const [a, b] = at(m.Q, m.c, f); return { x: a, y: b, label: film(f), tone: 'b' }; });
      const [a, b] = at(m.P, m.b, watch);
      marks.push({ x: a, y: b, label: person(watch), tone: 'a' });
      if (you) marks.push({ x: clip(you.tastes[0]), y: clip(k > 1 ? you.tastes[1] : you.level), label: 'you', tone: 'main' });
      const points = { x: px, y: py };
      if (whole) points.c = Uint8Array.from(px, (_, r) => +(r >= people.length));
      return { points, marks, ...(whole ? { title: `Every ${who} and every ${what} by taste`, axes } : {}) };
    },
    /** dp/dt of one person over the plane while the films stand still, the way so far, and the way on, which is known exactly */
    flow(m, whole = false) {
      const s = k + 1, H = new Float64Array(s * s), t = new Float64Array(s), z = new Float64Array(s), count = mine.count(watch), [g, h] = [0, k > 1 ? 1 : k];
      for (let r = 0; r < count; r++) {
        const row2 = mine.rows[mine.start[watch] + r], f = T.i[row2], e = T.v[row2] - m.c[f];
        for (let j = 0; j < k; j++) z[j] = m.Q[f * k + j];
        z[k] = set.level ? 1 : 0;
        for (let a = 0; a < s; a++) { t[a] += e * z[a]; for (let b = 0; b < s; b++) H[a * s + b] += z[a] * z[b]; }
      }
      for (let a = 0; a < s; a++) H[a * s + a] += set.lambda * count;
      const now = Float64Array.from({ length: s }, (_, j) => (j < k ? m.P[watch * k + j] : m.b[watch])), at = now.slice();
      const slope = (a, b) => { at[g] = a; at[h] = b; const out = []; for (const j of [g, h]) { let v = t[j]; for (let q = 0; q < s; q++) v -= H[j * s + q] * at[q]; out.push(v); } return out; };
      const { values, vectors } = eigSym(H, s), goal = solveSpd(H, t, s), rest = [], T1 = 6 / Math.max(1e-9, values[s - 1]);
      const part = Float64Array.from(values, (_, j) => { let v = 0; for (let q = 0; q < s; q++) v += vectors[j * s + q] * (now[q] - goal[q]); return v; });
      for (let p = 0; p <= 40; p++) { const time = T1 * (p / 40) ** 3, v = [goal[g], goal[h]]; for (let j = 0; j < s; j++) { const f = part[j] * Math.exp(-values[j] * time); v[0] += f * vectors[j * s + g]; v[1] += f * vectors[j * s + h]; } rest.push([clip(v[0]), clip(v[1])]); }
      past.push(now);
      return {
        ...(whole ? { title: `Where ${person(watch)} is pulled to while every ${what} stands still`, x, y, axes } : {}), arrows: flowOf(slope, { x, y }, 15, 11), at: [clip(now[g]), clip(now[h])],
        paths: [{ points: rest, tone: 'quiet', label: 'the flow from here on', dash: true }, { points: past.map((p) => [clip(p[g]), clip(p[h])]), tone: 'a', label: 'the way so far' }],
      };
    },
    /** the whole way in the turned directions */
    turnPast(V) { for (const p of past) { const old = p.slice(); for (let a = 0; a < k; a++) { let s = 0; for (let j = 0; j < k; j++) s += V[a * k + j] * old[j]; p[a] = s; } } past.length = Math.max(0, past.length - 1); },
    best(state, count = 8) {
      const all = Float64Array.from({ length: I }, (_, f) => guess(state, watch, f));
      return view.list(all, seen, `${person(watch)}: what is not rated yet, best first`, 'a', count);
    },
    list(all, out, title, tone, count = 8) {
      const order = Array.from({ length: I }, (_, f) => f).filter((f) => !out.has(f)), top = (order.length ? order : Array.from({ length: I }, (_, f) => f)).sort((a, b) => all[b] - all[a] || a - b).slice(0, count);
      return { title, limit: T.high > 0 ? T.high : undefined, items: top.map((f) => ({ label: film(f), value: all[f], tone })), first: top[0] };
    },
    series(m, step) {
      const s = strengths(m);
      strong.x.push(step); strong.y.forEach((l, j) => l.push(s[j]));
      return { title: 'How strong each taste is', x: strong.x.slice(), lines: strong.y.map((l, j) => ({ label: `taste ${j + 1}`, y: l.slice(), tone: TONES[j] })), axes: { x: 'round', y: 'strength' } };
    },
  };
  void rng; void target;
  return view;
}
const bars = ({ first, ...v }) => v;

/* ── The training ── */
function* train({ X, y, n, d, columns, target, params, way, rng, look, data }) {
  const k = params.tastes, lambda = params.lambda, { rate, rounds, fall, level } = params, set = { k, lambda, level };
  const T = tableOf(X, y, n, d), { U, I } = T;
  T.byPerson = groupsOf(T.u, n, U); T.byFilm = groupsOf(T.i, n, I);
  const heavy = n * (k + 1) > 20000, watch = Math.min(params.person, U) - 1, mine = [1, 2, 3, 4, 5, 6].map((j) => params[`you${j}`]), of = rounds + 3 + mine.filter((s) => s > 0).length;
  const m = blank(U, I, k), draw = rng.fork('start'), small = 0.1 * Math.max(1e-9, (T.high - T.low) / 4) ** 0.5;
  for (let j = 0; j < m.P.length; j++) m.P[j] = small * draw.normal();
  for (let j = 0; j < m.Q.length; j++) m.Q[j] = small * draw.normal();
  const stateOf = (now) => ({ m: now, mu: T.mu, low: T.low, high: T.high, lambda, level, ids: T.ids, at: [T.people.at, T.films.at] });
  const paint = look ? painter({ T, set, data, columns, target, watch, rng }) : null, keep = look ? thin(rounds, 90) : () => true;
  const end = (now) => stateOf(turned(now).m);
  let { loss, error } = lossOf(T, m, lambda), over = false, round = 0;
  const first = loss, kept = copyOf(m);
  let best = loss;
  const pictures = (s, step) => ({ matrix: paint.table(s), plane: paint.plane(s.m), flow: paint.flow(s.m), bars: bars(paint.best(s)), series: paint.series(s.m, step) });

  if (look) {
    const s = stateOf(m), start = paint.known();
    over = yield {
      phase: 'start', step: 0, of, eq: 'model', put: { mu: say(T.mu) }, values: { loss, error },
      say: `${n} ratings for ${say(U * I, 7)} pairs: ${say(100 - (100 * n) / (U * I))} % of the table is empty. The mean is ${say(T.mu)}.`,
      views: {
        'matrix:known': { ...start, title: 'The ratings that are known. 0 stands for an empty place' }, matrix: { ...paint.table(s), title: 'What the model says for every pair' },
        plane: paint.plane(m, true), flow: paint.flow(m, true), bars: bars(paint.best(s)), series: paint.series(m, 0),
      },
    };
  } else over = yield { phase: 'start', step: 0, of, values: { loss, error } };
  if (over) return end(m);

  if (way === 'sgd') {
    const { u, i, v } = T, { P, Q, b, c } = m, order = new Int32Array(n), all = rounds * n;
    for (let r = 0; r < n; r++) order[r] = r;
    for (round = 1; round <= rounds && !over; round++) {
      rng.shuffle(order);
      for (let t = 0; t < n; t++) {
        const r = order[t], a = u[r], f = i[r], p = a * k, q = f * k, eta = fall ? schedules.cosine((round - 1) * n + t, all, rate) : rate;
        let e = v[r] - b[a] - c[f];
        for (let j = 0; j < k; j++) e -= P[p + j] * Q[q + j];
        const near = look && round === 1 && t < 5, was = near ? P[p] : 0;
        if (near) {
          over = yield {
            phase: 'error', step: 0, of, eq: 'error', put: { r: say(v[r] + T.mu), 'r-hat': say(v[r] + T.mu - e), e: say(e) }, values: { loss, error },
            say: `${paint.person(a)} gave ${paint.film(f)} ${say(v[r] + T.mu)}. The model says ${say(v[r] + T.mu - e)}, so the error is ${say(e)}.`,
            views: { 'matrix:known': { lit: paint.at(a, f) }, matrix: { lit: paint.at(a, f) } },
          };
          if (over) break;
        }
        if (level) { b[a] += eta * (e - lambda * b[a]); c[f] += eta * (e - lambda * c[f]); }
        for (let j = 0; j < k; j++) { const x = P[p + j], z = Q[q + j]; P[p + j] += eta * (e * z - lambda * x); Q[q + j] += eta * (e * x - lambda * z); }
        if (near) {
          const now = stateOf(m);
          over = yield {
            phase: 'nudge', step: 0, of, eq: 'nudge', put: { eta: say(eta), e: say(e), p: say(P[p]) }, values: lossOf(T, m, lambda),
            say: `Only this ${columns[0]} and this ${columns[1]} move. Taste 1 of ${paint.person(a)} goes from ${say(was)} to ${say(P[p])}.`,
            views: { matrix: paint.table(now), plane: paint.plane(m), ...(a === watch ? { flow: paint.flow(m) } : {}) },
          };
          if (over) break;
        }
      }
      if (over) { ({ loss, error } = lossOf(T, m, lambda)); if (loss <= best) { best = loss; copyInto(kept, m); } break; }
      ({ loss, error } = lossOf(T, m, lambda));
      if (!(loss < 1e4 * (first + 1e-9))) {
        copyInto(m, kept); loss = best; ({ error } = lossOf(T, m, lambda));
        over = yield look ? { phase: 'nudge', step: round, of, eq: 'nudge', put: { eta: say(rate) }, values: { loss, error }, say: 'The steps are too long: the numbers grow without end. The best lists so far are kept. Take a smaller rate.', views: pictures(stateOf(m), round) } : { phase: 'nudge', step: round, of, values: { loss, error } };
        break;
      }
      if (loss <= best) { best = loss; copyInto(kept, m); }
      if (look ? keep(round) || round === rounds : heavy || round % 20 === 0) {
        over = yield look
          ? { phase: 'nudge', step: round, of, eq: 'nudge', put: { eta: say(fall ? schedules.cosine(round * n, all, rate) : rate) }, values: { loss, error }, say: `Round ${round}: ${n} ratings in random order, each moved one ${columns[0]} and one ${columns[1]}. The typical error is ${say(error)}.`, views: { ...pictures(stateOf(m), round), ...(round === 1 ? { 'matrix:known': { lit: null } } : {}) } }
          : { phase: 'nudge', step: round, of, values: { loss, error } };
      }
    }
    round = Math.min(round, rounds);
    copyInto(m, kept);
  } else if (way === 'als') {
    const part = 20000 / (k + 1);
    for (round = 1; round <= rounds && !over; round++) {
      const before = loss;
      for (const [phase, side, size, other, A, own, B, its] of [['people', T.byPerson, U, 'films', m.P, m.b, m.Q, m.c], ['films', T.byFilm, I, 'people', m.Q, m.c, m.P, m.b]]) {
        for (let from = 0; from < size; from += part) { solveSide(T, set, side, A, own, B, its, from = Math.round(from), Math.min(size, Math.round(from + part))); if (!look && size > part && (over = yield { phase, step: round, of, values: { loss, error } })) break; }
        if (over) break;
        if (look && (keep(round) || round === rounds)) {
          ({ loss, error } = lossOf(T, m, lambda));
          const g = phase === 'people' ? watch : Math.max(0, paint.yours[0]), name = phase === 'people' ? paint.person(g) : paint.film(g), count = side.count(g), s = stateOf(m);
          over = yield {
            phase, step: round, of, eq: phase, put: { n: count, p: `[${Array.from(A.subarray(g * k, g * k + Math.min(k, 3)), (w) => say(w)).join(', ')}${k > 3 ? ', …' : ''}]`, b: say(own[g]) }, values: { loss, error },
            say: `Round ${round}: every ${phase === 'people' ? columns[1] : columns[0]} stands still. The ${count} ratings ${phase === 'people' ? 'by' : 'of'} ${name} give ${k + (level ? 1 : 0)} equations. Typical error now ${say(error)}.`,
            views: phase === 'people' ? { matrix: paint.table(s), plane: paint.plane(m), flow: paint.flow(m), bars: bars(paint.best(s)) } : pictures(s, round),
          };
          if (over) break;
        }
        void other;
      }
      if (over) break;
      ({ loss, error } = lossOf(T, m, lambda));
      if (!look && (heavy || round % 20 === 0) && (over = yield { phase: 'films', step: round, of, values: { loss, error } })) break;
      if (before - loss <= 1e-13 * (1 + before)) break;
    }
    round = Math.min(round, rounds);
  } else {
    let g = copyOf(m), next = copyOf(m), ng = copyOf(m), eta = rate, time = 0;
    lossOf(T, m, lambda, g, level);
    for (round = 1; round <= rounds && !over; round++) {
      let now, tries = 0;
      for (;; tries++) {                                     // a step that raises the error is taken back and halved
        for (const key of ['P', 'Q', 'b', 'c']) for (let j = 0; j < m[key].length; j++) next[key][j] = m[key][j] - eta * g[key][j];
        now = lossOf(T, next, lambda, ng, level);
        if (now.loss <= loss || tries > 60) break;
        eta /= 2;
      }
      if (!(now.loss <= loss)) break;                        // no step helps any more: the lowest point that can be told apart
      time += eta;
      const gain = loss - now.loss;
      copyInto(m, next); [g, ng] = [ng, g]; ({ loss, error } = now);
      const done = gain <= 1e-15 * (1 + loss);
      if (look ? keep(round) || round === rounds || done : heavy || round % 20 === 0) {
        over = yield look
          ? { phase: 'downhill', step: round, of, eq: 'downhill', put: { eta: say(eta), t: say(time) }, values: { loss, error }, say: `Round ${round}: all ${n} ratings pull together, step length ${say(eta)}${tries ? `, halved ${tries === 1 ? 'once' : `${tries} times`}` : ''}. The flow is at time ${say(time)}, the typical error is ${say(error)}.`, views: pictures(stateOf(m), round) }
          : { phase: 'downhill', step: round, of, values: { loss, error } };
      }
      if (done) break;
      if (!tries) eta *= 1.1;
    }
    round = Math.min(round, rounds);
  }
  if (over || !look) { if (!look && !over) yield { phase: 'turn', step: round + 1, of, values: { loss, error } }; return end(m); }

  /* the directions of taste can be turned freely: the one that holds the most comes first */
  const { m: t, V } = turned(m), state = stateOf(t), order = paint.sorted(t), s = strengths(t);
  paint.turnPast(V);
  over = yield {
    phase: 'turn', step: round + 1, of, eq: 'turn', put: { s_1: say(s[0]), ...(k > 1 ? { s_2: say(s[1]) } : {}) }, values: { loss, error },
    say: k > 1 ? `Turned so that taste 1 holds the most: strength ${say(s[0])}, taste 2 has ${say(s[1])}. No guess changes. The table is sorted by taste 1.` : `There is only one taste, its strength is ${say(s[0])}. The table is sorted by it.`,
    views: { 'matrix:known': { ...paint.known(order), lit: null }, matrix: { ...paint.table(state, order), title: 'What the model says, sorted by taste 1' }, plane: paint.plane(t), flow: paint.flow(t), bars: bars(paint.best(state)) },
  };
  if (over) return state;

  /* the visitor as a new person: only the small system for one person is solved, nothing else moves */
  const films = [], stars = [];
  const none = foldIn(state, [], []), plain = paint.list(none.all, new Set(), 'You have rated nothing yet: the same list for everybody', 'quiet');
  let step = round + 2;
  over = yield { phase: 'you', step, of, eq: 'you', put: { n: 0 }, values: { loss, error }, say: `You are new here. Without a rating of yours the model can only name what most people like: ${paint.film(plain.first)}, ${say(none.all[plain.first])}.`, views: { bars: bars(plain), plane: paint.plane(t, false, none) } };
  for (let j = 0; j < 6 && !over; j++) {
    if (!(mine[j] > 0) || paint.yours[j] < 0) continue;
    films.push(paint.yours[j]); stars.push(inside(mine[j], T.low, T.high));
    const you = foldIn(state, films, stars), list = paint.list(you.all, new Set(films), 'You: what you have not rated yet, best first', 'main');
    over = yield {
      phase: 'you', step: ++step, of, eq: 'you', put: { n: films.length, p: `[${Array.from(you.tastes.subarray(0, 3), (w) => say(w)).join(', ')}${k > 3 ? ', …' : ''}]`, b: say(you.level) }, values: { loss, error },
      say: `You give ${paint.film(films.at(-1))} ${say(stars.at(-1))}. Your tastes are now ${Array.from(you.tastes.subarray(0, 2), (w) => say(w, 2)).join(' and ')}. First for you: ${paint.film(list.first)}, ${say(you.all[list.first])}.`,
      views: { bars: bars(list), plane: paint.plane(t, false, you) },
    };
  }
  return state;
}

const predict = (state, X, n) => {
  const d = X.length / Math.max(1, n), [a, f] = state.at;
  return Float64Array.from({ length: n }, (_, r) => guess(state, a.get(X[r * d]) ?? -1, f.get(X[r * d + 1]) ?? -1));
};

const you = (j) => ({ id: `you${j + 1}`, label: `You: ${YOURS[j]}`, kind: 'number', min: 0, max: 5, step: 0.5, def: 0, say: `Your stars, 0 if you don't know it. In other data: for the thing with the ${['', 'second ', 'third ', 'fourth ', 'fifth ', 'sixth '][j]}most ratings.` });

export default {
  slug: 'matrix-factorisation',
  task: 'recommend',
  needs: { y: 'number', rows: [2, 200000], features: [2, 2] },
  params: [
    { id: 'tastes', label: 'Tastes', sign: 'k', kind: 'whole', min: 1, max: 12, step: 1, def: 2, say: 'How many hidden numbers each person and each film gets.' },
    { id: 'lambda', label: 'Pull to the middle', sign: '\\lambda', kind: 'number', min: 0.001, max: 2, step: 0.001, def: 0.05, log: true, say: 'Keeps all numbers small, so that few ratings can not push somebody far out.' },
    { id: 'level', label: 'Own level for everybody', kind: 'switch', def: true, say: 'Some people always give more stars, some films always get more. One number each holds that.' },
    { id: 'rounds', label: 'Most rounds', sign: 'T', kind: 'whole', min: 1, max: 1000, step: 1, def: 100, say: 'How often all ratings are used. It ends sooner when nothing gets better.' },
    { id: 'rate', label: 'Learning rate', sign: '\\eta', kind: 'number', min: 0.001, max: 0.5, step: 0.001, def: 0.03, log: true, ways: ['sgd', 'flow'], say: 'How far one rating moves its person and its film.' },
    { id: 'fall', label: 'Let the rate fall', kind: 'switch', def: true, ways: ['sgd'], say: 'The steps become shorter along a cosine, so the shaking ends.' },
    { id: 'person', label: 'Person to watch', kind: 'whole', min: 1, max: 60, step: 1, def: 1, say: 'Whose path and suggestions are drawn during the training.' },
    ...YOURS.map((_, j) => you(j)),
  ],
  ways: [
    { id: 'sgd', label: 'One rating at a time', say: 'Each rating moves one person and one film a little.' },
    { id: 'als', label: 'One side at a time', say: 'Films stand still and all people are solved exactly, then the other way round.' },
    { id: 'flow', label: 'All ratings together', say: 'The slope of the whole error decides each step, as in the differential equation.' },
  ],
  where: ['browser', 'server'],
  cost({ n, params, way, look }) {
    const k = params.tastes, s = k + 1, U = n, pictures = look ? 120 * (2400 * (k + 4) * 4 + 3e5 + 400 * s * s * s) + n * 400 : 0;
    const one = way === 'als' ? 2 * (n * s * s * 2.5 + 2 * U * (s * s * s + 30 * s) * 1.5) + n * (3 * k + 14) : way === 'flow' ? 3 * n * (6 * k + 20) + 8 * U * s : n * (8 * k + 45) + U * s * 2;
    return { ops: params.rounds * one + n * 600 + pictures + 2e6, bytes: n * 220 + 8 * 2 * U * s * (way === 'flow' ? 5 : 2) + 3e6 + (look ? 1.5e7 : 0) };
  },
  grads({ X, y, n, d, params, rng }) {
    const T = tableOf(X, y, n, d), k = 3, m = blank(T.U, T.I, k), keys = ['P', 'Q', 'b', 'c'], size = keys.reduce((a, key) => a + m[key].length, 0), g = copyOf(m);
    const spread = (theta, to) => { let at = 0; for (const key of keys) { to[key].set(theta.subarray(at, at + to[key].length)); at += to[key].length; } };
    return [{ name: 'mean of the squared errors and lengths', start: Float64Array.from({ length: size }, () => 0.7 * rng.normal()), f: (theta, grad) => { spread(theta, m); const { loss } = lossOf(T, m, params.lambda, g); let at = 0; for (const key of keys) for (const v of g[key]) grad[at++] = v / n; return loss; } }];
  },
  train,
  predict,
  save: ({ m, mu, low, high, lambda, level, ids }) => ({ tastes: m.k, mean: mu, low, high, lambda, level, people: Array.from(ids[0]), films: Array.from(ids[1]), P: Array.from(m.P), Q: Array.from(m.Q), b: Array.from(m.b), c: Array.from(m.c) }),
  load(s) {
    const ids = [Float64Array.from(s.people), Float64Array.from(s.films)], m = { U: ids[0].length, I: ids[1].length, k: s.tastes, P: Float64Array.from(s.P), Q: Float64Array.from(s.Q), b: Float64Array.from(s.b), c: Float64Array.from(s.c) };
    return { m, mu: s.mean, low: s.low, high: s.high, lambda: s.lambda, level: s.level, ids, at: ids.map((list) => new Map(Array.from(list, (v, i) => [v, i]))) };
  },
};
