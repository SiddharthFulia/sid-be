// Self-organising map: a net of nodes is laid into the data. Every row pulls at its nearest node and, less strongly, at the nodes beside it on the net.
// Two ways: all rows pull together (batch), or one row after the other (Kohonen's own rule).
import { standardise } from '../../core/data.js';
import { fitTo, flowOf, say, someRows, thin } from '../../core/fit.js';
import { judgeMap, widest } from '../_maps/numbers.js';
import { found, heights, judgeNet, makeNet, nearestNode } from './net.js';

const TONES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], LOW = 0.01;   // LOW: the step length for the last row
/** How wide the pull is in round t of T: from the first to the last reach, by the same factor each time. */
const reachAt = (t, first, last) => first * (last / first) ** t;
const firstReach = ({ across, up, reach, last }) => Math.max(last, reach * Math.max(across, up));

/** The net at the start: flat along the two widest directions, one deviation to each side, or on rows drawn by chance. */
function begin(Z, n, d, net, start, rng) {
  const M = new Float64Array(net.K * d), { w, h, K } = net;
  if (start === 'chance') { const order = rng.order(n); for (let k = 0; k < K; k++) { const r = k < n ? order[k] : rng.int(n); for (let j = 0; j < d; j++) M[k * d + j] = Z[r * d + j]; } return M; }
  const { dirs, places, middle } = widest(Z, n, d, 2), wide = [0, 0];
  for (let i = 0; i < 2 * n; i++) wide[i % 2] += places[i] ** 2 / n;
  const a = Math.sqrt(wide[0]), b = Math.sqrt(wide[1]), long = w >= h, X = Math.max(...net.x) || 1, U = Math.max(...net.y) || 1;
  for (let k = 0; k < K; k++) {
    const u = w > 1 ? (2 * net.x[k]) / X - 1 : 0, v = h > 1 ? (2 * net.y[k]) / U - 1 : 0, p = (long ? u : v) * a, q = (long ? v : u) * b;
    for (let j = 0; j < d; j++) M[k * d + j] = middle[j] + p * dirs[j] + q * dirs[d + j];
  }
  return M;
}

function* train(input) {
  const { X, n, d, params, way, rng, look, data } = input, { rounds } = params, online = way === 'online', net = makeNet(params.across, params.up, params.shape), { K, gap } = net;
  const S = standardise(X, n, d, params.scale && !data?.picture), Z = S.X, M = begin(Z, n, d, net, params.start, rng.fork('start')), wide = firstReach(params), some = someRows(n, look ? 2000 : 500);
  const end = () => ({ k: 2, d, across: params.across, up: params.up, shape: params.shape, nodes: M, mean: S.mean, scale: S.scale });
  const values = () => { const { error, fold } = judgeNet(Z, n, d, M, net, some); return { loss: error, fold }; };
  const scene = look ? makeScene(input, Z, M, net, { rounds, online }) : null;
  let now = values();
  if (yield look ? scene.start(now, wide) : { phase: 'start', step: 0, of: rounds, values: now }) return end();

  const part = Math.max(1, Math.min(n, Math.floor(1.5e8 / (K * (d + 2) * (online ? 2.5 : 1))))), keep = look ? thin(rounds, online ? 70 : 45) : null, H = new Float64Array(K * K);
  if (online) {
    /* one row after the other. Step length and reach shrink with every row */
    const draw = rng.fork('draw'), all = rounds * n;
    let t = 0;
    for (let round = 1; round <= rounds; round++) {
      const order = draw.order(n);
      for (let q = 0; q < n; q++, t++) {
        if (q && q % part === 0 && !look && (yield { phase: 'pull', step: round - 1, of: rounds, values: now })) return end();
        const i = order[q], p = i * d, c = nearestNode(Z, p, M, K, d), reach = reachAt(t / all, wide, params.last), rate = params.rate * (LOW / params.rate) ** (t / all), f = -0.5 / (reach * reach), far = 40 * reach * reach;
        const tell = look && round === 1 && q < 6 ? { i, c, rate, reach, from: M.slice(c * d, c * d + d), way: Math.sqrt(found) } : null;
        for (let k = 0, o = c * K; k < K; k++) {
          const s = gap[o + k];
          if (s > far) continue;
          const g = rate * Math.exp(f * s), m = k * d;
          for (let j = 0; j < d; j++) M[m + j] += g * (Z[p + j] - M[m + j]);
        }
        if (tell) { now = values(); if (yield scene.single(tell, q + 1, now)) return end(); }
      }
      const over = round === rounds;
      if (look ? !keep(round) && !over : !over && round % Math.max(1, Math.floor(3e7 / (n * K * d + 1))) !== 0) continue;
      now = values();
      if (yield look ? scene.round({ round, over, now, reach: reachAt(round / rounds, wide, params.last), rate: params.rate * (LOW / params.rate) ** (round / rounds) }) : { phase: over ? 'done' : 'pull', step: round, of: rounds, values: now }) return end();
    }
    return end();
  }
  /* all rows together: who belongs to which node, then every node goes to the weighted mean of all rows */
  const sum = new Float64Array(K * d), count = new Float64Array(K), owner = new Int32Array(n);
  for (let round = 1; round <= rounds; round++) {
    const reach = rounds > 1 ? reachAt((round - 1) / (rounds - 1), wide, params.last) : params.last, over = round === rounds, show = look && (keep(round) || over);
    sum.fill(0); count.fill(0);
    let error = 0;
    for (let i = 0; i < n; i++) {
      const p = i * d, c = owner[i] = nearestNode(Z, p, M, K, d);
      error += found; count[c]++;
      for (let j = 0, o = c * d; j < d; j++) sum[o + j] += Z[p + j];
      if (i % part === part - 1 && i < n - 1 && !look && (yield { phase: 'match', step: round - 1, of: rounds, values: now })) return end();
    }
    if (show && (yield scene.match({ round, reach, count, owner, now }))) return end();
    for (let a = 0; a < K * K; a++) H[a] = Math.exp((-0.5 * gap[a]) / (reach * reach));
    let moved = 0;
    for (let k = 0; k < K; k++) {
      let all = 0;
      for (let c = 0; c < K; c++) if (count[c]) all += H[k * K + c] * count[c];
      if (!(all > 1e-300)) continue;                     // no row near enough on the net: this node stays
      for (let j = 0; j < d; j++) { let s = 0; for (let c = 0; c < K; c++) if (count[c]) s += H[k * K + c] * sum[c * d + j]; s /= all; moved += (s - M[k * d + j]) ** 2; M[k * d + j] = s; }
    }
    if (show || over || (!look && round % Math.max(1, Math.floor(6e7 / (n * K * d + 1))) === 0)) {
      now = values();
      if (yield look ? scene.move({ round, over, reach, now, moved: Math.sqrt(moved / K) }) : { phase: over ? 'done' : 'move', step: round, of: rounds, values: now }) return end();
    }
  }
  return end();
}

/** The sentences and pictures of a watched run. The nodes M change outside, this only reads them. */
function makeScene(input, Z, M, net, { rounds, online }) {
  const { n, d, y, classes, names, columns, params, data, rng } = input, { K, w, h, links, gap } = net, flat = d <= 2, W = flat ? null : widest(Z, n, d, 2), rows = someRows(n, 1800), one = rng.fork('picture').int(K), kind = y && classes > 1 ? classes : 0;
  const place = (A, o) => (flat ? [A[o], d > 1 ? A[o + 1] : 0] : [0, 1].map((c) => { let s = 0; for (let j = 0; j < d; j++) s += (A[o + j] - W.middle[j]) * W.dirs[c * d + j]; return s; }));
  const axes = flat ? { x: columns[0], y: columns[1] ?? 'one column only' } : { x: 'widest direction', y: 'second direction' }, path = [], grey = data?.picture && data.picture[0] * data.picture[1] === d && K <= 400 ? data.picture : null;
  const few = someRows(n, 250), seats = few.length, known = new Float64Array(seats), owner = new Int32Array(seats);
  const points = () => { const p = { x: new Float32Array(rows.length), y: new Float32Array(rows.length) }; rows.forEach((r, i) => { [p.x[i], p.y[i]] = place(Z, r * d); }); if (y) { if (kind) p.c = Uint8Array.from(rows, (r) => y[r]); else p.v = Float32Array.from(rows, (r) => y[r]); } return p; };
  const still = points(), web = (lit = -1) => { const at = Array.from({ length: K }, (_, k) => place(M, k * d)); return links.map(([a, b]) => [...at[a], ...at[b], a === lit || b === lit ? 'main' : 'quiet']); };
  const plane = (more = {}) => ({ points: still, axes, links: web(more.node), ...(more.marks ? { marks: more.marks } : {}), ...(more.lit ? { lit: more.lit } : {}) });
  /** The net itself: size of a node for its rows, colour for the class that most of them have. */
  const map = () => {
    const count = new Float64Array(K), each = kind ? new Float64Array(K * kind) : null;
    for (let i = 0; i < n; i += Math.max(1, Math.floor(n / 4000))) { const c = nearestNode(Z, i * d, M, K, d); count[c]++; if (kind) each[c * kind + y[i]]++; }
    const tone = (c) => { if (!kind || !count[c]) return 'quiet'; let b = 0; for (let q = 1; q < kind; q++) if (each[c * kind + q] > each[c * kind + b]) b = q; return TONES[b % 8]; };
    return { title: kind ? 'The net: size for the rows of a node, colour for their most frequent class' : 'The net: the size of a node stands for its rows', nodes: Array.from({ length: K }, (_, k) => ({ id: k, x: net.x[k], y: -net.y[k], value: count[k], tone: tone(k) })), edges: links };
  };
  const walls = () => ({ title: 'Mean distance of each node to its neighbours on the net', rows: h, cols: w, values: Float32Array.from(heights(M, d, net)), tone: 'one-sided', axes: { x: 'across', y: 'up' } });
  const pictures = () => { let most = 0; for (const v of Z) most = Math.max(most, v); const v = new Uint8Array(K * d); for (let i = 0; i < K * d; i++) v[i] = Math.max(0, Math.min(255, Math.round((255 * M[i]) / (most || 1)))); return { title: 'What the nodes stand for', w: grey[0], h: grey[1], count: K, values: v, cols: w }; };
  /** Where the mean pull of all rows would carry node `one` from any place of the picture. The other nodes stand still, rows may change their node. */
  const flow = (reach) => {
    path.push(place(M, one * d));
    for (let q = 0; q < seats; q++) { let least = Infinity, best = one; for (let k = 0; k < K; k++) { if (k === one) continue; let s = 0; for (let j = 0, p = few[q] * d; j < d && s < least; j++) s += (Z[p + j] - M[k * d + j]) ** 2; if (s < least) { least = s; best = k; } } known[q] = least; owner[q] = best; }
    const home = place(M, one * d), rest = Float64Array.from({ length: seats }, (_, q) => { const a = place(Z, few[q] * d); let s = 0; for (let j = 0; j < d; j++) s += (Z[few[q] * d + j] - M[one * d + j]) ** 2; return flat && d > 1 ? 0 : Math.max(0, s - (a[0] - home[0]) ** 2 - (a[1] - home[1]) ** 2); }), at = Float64Array.from({ length: 2 * seats }, (_, q) => place(Z, few[q >> 1] * d)[q & 1]);
    const pullAt = (u, v) => { let gx = 0, gy = 0; for (let q = 0; q < seats; q++) { const a = at[2 * q] - u, b = at[2 * q + 1] - v, c = a * a + b * b + rest[q] < known[q] ? one : owner[q], f = Math.exp((-0.5 * gap[c * K + one]) / (reach * reach)) / seats; gx += f * a; gy += f * b; } return [gx, gy]; };
    const box = fitTo([still], { air: 0.06, square: false }), across = [box.x0, box.x1], up = [box.y0, box.y1], inside = (p) => [Math.min(box.x1, Math.max(box.x0, p[0])), Math.min(box.y1, Math.max(box.y0, p[1]))];
    return { title: `Where node ${one + 1} is pulled`, x: across, y: up, arrows: flowOf(pullAt, { x: across, y: up }, 15, 11), axes, at: inside(path[path.length - 1]), paths: [{ points: path.map(inside), tone: 'main', label: `node ${one + 1}` }] };
  };
  const full = (reach, more) => ({ plane: plane(more), graph: map(), matrix: walls(), flow: flow(reach), ...(grey ? { pictures: pictures() } : {}) });
  const numbers = ({ loss, fold }) => `The error is ${say(loss)}, and ${say(100 * fold)} % of the rows lie across a fold.`;
  return {
    start: (values, reach) => ({ phase: 'start', step: 0, of: rounds, eq: 'error', put: { K, E: say(values.loss) }, values, views: full(reach, { marks: [] }), say: params.start === 'plane' ? `A net of ${w} × ${h} nodes lies flat along the two widest directions of the rows. ${numbers(values)}` : `Each of the ${K} nodes starts on a row drawn by chance, so the net is crumpled. ${numbers(values)}` }),
    match: ({ round, reach, count, owner: who, now }) => {
      let empty = 0, top = 0;
      for (let k = 0; k < K; k++) { if (!count[k]) empty++; if (count[k] > count[top]) top = k; }
      void who;
      return { phase: 'match', step: round, of: rounds, eq: 'winner', put: { c: top + 1 }, values: now, views: { plane: plane({ node: top, marks: [{ x: place(M, top * d)[0], y: place(M, top * d)[1], label: `node ${top + 1}` }] }) }, say: `Round ${round}: every row looks for its nearest node. Node ${top + 1} gets the most, ${count[top]} of ${n}, and ${empty} ${empty === 1 ? 'node gets' : 'nodes get'} none. The reach is ${say(reach)}.` };
    },
    move: ({ round, over, reach, now, moved }) => ({ phase: over ? 'done' : 'move', step: round, of: rounds, eq: over ? 'error' : 'batch', put: over ? { E: say(now.loss) } : { '\\sigma': say(reach), 'h_{ck}': say(Math.exp(-0.5 / (reach * reach))) }, values: now, views: full(reach, { marks: [] }), say: over ? `The net lies in the data. ${numbers(now)}` : `Round ${round}: the nodes move by ${say(moved)} on average. A neighbour counts ${say(Math.exp(-0.5 / (reach * reach)))}. ${numbers(now)}` }),
    single: ({ i, c, rate, reach, way }, t, now) => ({ phase: 'pull', step: 0, of: rounds, eq: 'online', put: { '\\eta': say(rate), '\\sigma': say(reach), 'h_{ck}': say(Math.exp(-0.5 / (reach * reach))) }, values: now, views: { plane: plane({ node: c, lit: rows.includes(i) ? [rows.indexOf(i)] : [], marks: [{ x: place(Z, i * d)[0], y: place(Z, i * d)[1], label: `row ${i + 1}` }] }) }, say: `Step ${t}: row ${i + 1} is ${say(way)} away from its nearest node ${c + 1}. That node goes ${say(100 * rate)} % of the way, a neighbour ${say(100 * rate * Math.exp(-0.5 / (reach * reach)))} %.` }),
    round: ({ round, over, now, reach, rate }) => ({ phase: over ? 'done' : 'pull', step: round, of: rounds, eq: over ? 'error' : 'shrink', put: over ? { E: say(now.loss) } : { '\\eta': say(rate), '\\sigma': say(reach) }, values: now, views: full(reach, { marks: [], lit: [] }), say: over ? `The net lies in the data. ${numbers(now)}` : `Round ${round}: every row has pulled ${round === 1 ? 'once' : `${round} times`}. Step length ${say(rate)}, reach ${say(reach)}. ${numbers(now)}` }),
  };
}

/* ── What a trained net answers ── */
/** The place of every row on the net: the place of its nearest node. */
function space({ nodes, d, mean, scale, across, up, shape }, X, n) {
  const net = makeNet(across, up, shape), out = new Float64Array(2 * n), z = new Float64Array(d);
  for (let i = 0; i < n; i++) { for (let j = 0; j < d; j++) z[j] = (X[i * d + j] - mean[j]) / scale[j]; const k = nearestNode(z, 0, nodes, net.K, d); out[2 * i] = net.x[k]; out[2 * i + 1] = net.y[k]; }
  return out;
}
const predict = (state, X, n) => { const s = space(state, X, n), out = new Float64Array(n); for (let i = 0; i < n; i++) out[i] = s[2 * i]; return out; };
function score(state, { X, n }) {
  const { nodes, d, mean, scale, across, up, shape } = state, rows = someRows(n, 20000), Z = new Float64Array(rows.length * d);
  rows.forEach((r, i) => { for (let j = 0; j < d; j++) Z[i * d + j] = (X[r * d + j] - mean[j]) / scale[j]; });
  const { error, fold } = judgeNet(Z, rows.length, d, nodes, makeNet(across, up, shape)), m = Math.min(rows.length, 4000), T = m >= 5 ? judgeMap(Z, m, d, space(state, takeFirst(X, rows, m, d), m)) : {};
  return { inertia: error, fold, ...(T.trust === undefined ? {} : { trust: T.trust }) };
}
const takeFirst = (X, rows, m, d) => { const out = new Float64Array(m * d); for (let i = 0; i < m; i++) for (let j = 0; j < d; j++) out[i * d + j] = X[rows[i] * d + j]; return out; };

export default {
  slug: 'self-organising-map',
  task: 'reduction',
  needs: { y: 'none', rows: [2, 500000], features: [1, 500] },
  params: [
    { id: 'across', label: 'Nodes across', kind: 'whole', min: 2, max: 30, step: 1, def: 12, say: 'How many nodes stand side by side.' },
    { id: 'up', label: 'Nodes up', kind: 'whole', min: 1, max: 30, step: 1, def: 9, say: 'How many rows of nodes lie above each other. With 1 the net is a string.' },
    { id: 'shape', label: 'Shape of the net', kind: 'choice', choices: [['hex', 'Six neighbours'], ['square', 'Four neighbours']], def: 'hex', say: 'How the nodes are joined: like a honeycomb or like squared paper.' },
    { id: 'rounds', label: 'Rounds', sign: 'T', kind: 'whole', min: 1, max: 200, step: 1, def: 30, say: 'How often all rows are shown to the net.' },
    { id: 'reach', label: 'First reach', kind: 'number', min: 0.05, max: 1, step: 0.05, def: 0.5, say: 'How far a pull is felt at the beginning, as a part of the longer side.' },
    { id: 'last', label: 'Last reach', sign: '\\sigma_1', kind: 'number', min: 0.1, max: 3, step: 0.1, def: 0.7, say: 'How far a pull is felt at the end, in steps of the net. Small: the net follows the rows closely and may fold.' },
    { id: 'rate', label: 'First step length', sign: '\\eta_0', kind: 'number', min: 0.02, max: 1, step: 0.01, def: 0.5, ways: ['online'], say: 'Which part of the way to the row its node goes at the beginning. It falls to 0.01.' },
    { id: 'start', label: 'Start', kind: 'choice', choices: [['plane', 'Flat'], ['chance', 'On rows by chance']], def: 'plane', say: 'Where the nodes stand before the first round.' },
    { id: 'scale', label: 'Bring columns to one scale', kind: 'switch', def: true, say: 'Every column gets mean 0 and deviation 1. Pictures stay as they are.' },
  ],
  ways: [
    { id: 'batch', label: 'All rows together', say: 'Every node goes to the weighted mean of the rows, round after round.' },
    { id: 'online', label: 'Row by row', say: 'Each row pulls at once. This is the rule of Kohonen.' },
  ],
  where: ['browser', 'server'],
  cost({ n, d, params, way, look }) {
    const K = params.across * params.up, T = params.rounds;
    return { ops: T * (way === 'online' ? n * K * (1.5 * d + 10) : n * K * (d + 3) + K * K * (d + 12)) + Math.min(n * d * d, 3e8) + 20 * d ** 3 + 60 * n * d + 2e7 + (look ? 100 * (K * d * 300 + K * 250 * d + 165 * 250 * 15 + Math.min(n, 4000) * K * (d + 2) * 2 + 2e5) : 30 * 500 * K * d) + 3e6 * (d + 20), bytes: 8 * n * d + 40 * n + 24 * K * K + 40 * K * d + 3e6 + (look ? 2e7 : 0) };
  },
  grads: ({ X, n, d, params, rng }) => {                 // the energy of Heskes: the winner of a row is the node that costs least with its neighbours
    const net = makeNet(Math.min(4, params.across), Math.min(3, params.up), params.shape), { K, gap } = net, reach = 0.9;
    return [{
      name: 'the energy, by every node', start: Float64Array.from({ length: K * d }, (_, i) => X[(Math.floor(i / d) % n) * d + (i % d)] + 0.3 * rng.normal()),
      f(M, grad) {
        const far = new Float64Array(K), step = new Float64Array(K);
        let energy = 0;
        grad.fill(0);
        for (let i = 0; i < n; i++) {
          let best = 0, least = Infinity;
          for (let k = 0; k < K; k++) { let s = 0; for (let j = 0; j < d; j++) s += (X[i * d + j] - M[k * d + j]) ** 2; far[k] = s; }
          for (let c = 0; c < K; c++) { let s = 0; for (let k = 0; k < K; k++) s += Math.exp((-0.5 * gap[c * K + k]) / (reach * reach)) * far[k]; if (s < least) { least = s; best = c; } }
          energy += least / (2 * n);
          for (let k = 0; k < K; k++) { step[k] = Math.exp((-0.5 * gap[best * K + k]) / (reach * reach)) / n; for (let j = 0; j < d; j++) grad[k * d + j] += step[k] * (M[k * d + j] - X[i * d + j]); }
        }
        return energy;
      },
    }];
  },
  train, predict, space, score,
  save: ({ nodes, d, mean, scale, across, up, shape }) => ({ nodes: Array.from({ length: across * up }, (_, k) => Array.from(nodes.subarray(k * d, k * d + d))), mean: Array.from(mean), scale: Array.from(scale), across, up, shape }),
  load: ({ nodes, mean, scale, across, up, shape }) => ({ k: 2, d: mean.length, across, up, shape, nodes: Float64Array.from(nodes.flat()), mean: Float64Array.from(mean), scale: Float64Array.from(scale) }),
};
