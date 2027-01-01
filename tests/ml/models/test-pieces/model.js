// Learns a line from pieces, one row after the other, so its weights depend on the order, on chance and on every bit of
// what a pause keeps. It also writes down which pieces it saw: one that is missing or comes twice is seen at once.
const spin = (ms) => { for (const end = performance.now() + ms; performance.now() < end;); };
const whole = (id, min, max, def) => ({ id, label: id, kind: 'whole', min, max, step: 1, def, say: 'For the tests.' });
export default {
  slug: 'test-pieces', task: 'regression', needs: { y: 'number', rows: [1, 1e10], features: [1, 1000] }, where: ['browser', 'server', 'gpu'], ways: [{ id: 'usual', label: 'Usual', say: '' }],
  params: [whole('ms', 0, 5000, 10), whole('kb', 0, 40_000, 0)], cost: ({ d }) => ({ ops: 1e6, bytes: 64 * d + 1e6 }),
  *train({ y, n, d }) { yield { phase: 'work', step: 0, of: 1, values: { loss: 1 } }; let s = 0; for (let i = 0; i < n; i++) s += y[i]; return { w: [...Array(d).fill(0), s / n], seen: [] }; },
  predict: ({ w }, X, n) => { const d = w.length - 1; return Float64Array.from({ length: n }, (_, i) => { let v = w[d]; for (let j = 0; j < d; j++) v += w[j] * X[i * d + j]; return v; }); },
  save: ({ w, seen }) => ({ w, seen }), load: (s) => s,
  stream: {
    passes: [1, 20, 2], exact: false, mix: false,
    begin: ({ d, params }) => ({ w: Array(d + 1).fill(0), seen: [], ms: params.ms, fill: 'x'.repeat(params.kb * 1024) }),
    piece(s, { X, y, n }, { pass, part, rng }) {
      const d = s.w.length - 1, t = performance.now();
      let sum = 0;
      for (let i = 0; i < n; i++) {
        let e = s.w[d] - y[i]; const rate = 0.01 + 0.002 * rng.next();
        for (let j = 0; j < d; j++) e += s.w[j] * X[i * d + j];
        for (let j = 0; j < d; j++) s.w[j] -= rate * e * X[i * d + j];
        s.w[d] -= rate * e; sum += e * e;
      }
      s.seen.push([pass, part]);
      spin(s.ms - (performance.now() - t));
      return { phase: 'learn', values: { loss: sum / n } };
    },
    end: (s) => s, keep: (s) => s, back: (s) => s,
  },
};
