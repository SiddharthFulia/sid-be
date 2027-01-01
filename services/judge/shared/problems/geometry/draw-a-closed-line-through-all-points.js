// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const turn = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) || 0
const name = (p) => `(${p[0]}, ${p[1]})`
const between = (a, b, p) => (p[0] - a[0]) * (p[0] - b[0]) <= 0 && (p[1] - a[1]) * (p[1] - b[1]) <= 0
function meet(a, b, c, d) {
  const [s, t, u, v] = [turn(a, b, c), turn(a, b, d), turn(c, d, a), turn(c, d, b)].map(Math.sign)
  return (s !== t && u !== v) || (!s && between(a, b, c)) || (!t && between(a, b, d)) || (!u && between(c, d, a)) || (!v && between(c, d, b))
}
const doubled = (s, u, v) => turn(s, u, v) === 0 && (u[0] - s[0]) * (v[0] - s[0]) + (u[1] - s[1]) * (v[1] - s[1]) > 0
function isClean(q) {
  const n = q.length
  for (let i = 0; i < n; i++) {
    const a = q[i], b = q[(i + 1) % n]
    if (doubled(b, a, q[(i + 2) % n])) return false
    for (let j = i + 2; j < n; j++) if ((j + 1) % n !== i && meet(a, b, q[j], q[(j + 1) % n])) return false
  }
  return true
}
export default {
  level: 'medium',
  call: {
    name: 'chainOrder',
    takes: { hooks: { type: 'int[][]', label: 'Places of the hooks', min: -30000000, max: 30000000, least: 3, upTo: 2000, wide: 2, most: 8 } },
    gives: 'int[]',
    valid({ hooks }) {
      if (hooks.some((p) => p.length !== 2)) return 'Every hook needs exactly two numbers, x and y.'
      if (new Set(hooks.map(String)).size < hooks.length) return 'Two hooks are at the same place. Each place may be given once.'
      if (hooks.every((p) => turn(hooks[0], hooks[1], p) === 0)) return 'All hooks are on one line. The chain would have to come back along itself.'
    },
  },
  examples: [
    { in: { hooks: [[4, 2], [1, 5], [4, 8], [9, 7], [6, 0], [6, 4], [10, 2]] }, out: [4, 6, 3, 5, 2, 1, 0], why: 'From (6, 0) round to the right and back over (4, 2). In the order of the list the chain would cross itself.' },
    { in: { hooks: [[0, 0], [2, 2], [3, 0], [0, 4], [4, 4], [0, 2]] }, out: [0, 2, 1, 4, 3, 5], why: 'Three hooks lie on the left side. The chain comes down there, first over (0, 4), then over (0, 2).' },
    { in: { hooks: [[7, 1], [2, 2], [5, 6]] }, out: [0, 2, 1], why: 'With three hooks every order gives the same triangle.' },
  ],
  cases: [
    { name: 'All but one hook on one line', in: { hooks: [[4, 0], [8, 0], [0, 0], [6, 0], [2, 0], [5, 3]] } },
    { name: 'The odd hook is below the line', in: { hooks: [[1, 5], [7, 5], [3, 5], [5, 5], [4, 1]] } },
    { name: 'Three hooks on the last ray', in: { hooks: [[3, 3], [10, 4], [9, 0], [5, 2], [7, 1], [6, 7]] } },
    { name: 'A row that falls to the right', in: { hooks: [[0, 6], [6, 0], [2, 4], [4, 2], [1, 9]] } },
    { name: 'Three hooks on the first ray', in: { hooks: [[7, 3], [3, 1], [1, 0], [5, 2], [2, 6]] } },
    { name: 'A grid of three by three', in: { hooks: [[1, 1], [0, 0], [2, 2], [0, 2], [2, 0], [1, 0], [0, 1], [2, 1], [1, 2]] } },
    { name: 'Two upright rows', in: { hooks: [[0, 0], [5, 1], [0, 3], [5, 4], [0, 6], [5, 7]] } },
    { name: 'One hook in the middle of four', in: { hooks: [[-4, -4], [4, 4], [0, 0], [4, -4], [-4, 4]] } },
    { name: 'The corners of the largest hall', in: { hooks: [[-30000000, -30000000], [30000000, 30000000], [30000000, -30000000], [-30000000, 30000000], [29999999, 29999998], [-29999999, 29999998]] } },
  ],
  large: [12, 2000],
  random(r, n) {
    const m = n ?? r.int(3, 7), side = n ? Math.ceil(Math.sqrt(m)) : 8
    for (;;) {
      const seen = new Map()
      while (seen.size < m) {
        const p = n && r.chance(0.4) ? [r.int(-30000000, 30000000), r.int(-30000000, 30000000)] : [r.int(0, side), r.int(0, n ? side : 6)]
        seen.set(String(p), p)
      }
      const hooks = [...seen.values()]
      if (!hooks.every((p) => turn(hooks[0], hooks[1], p) === 0)) return { hooks }
    }
  },
  worst(n) {
    const side = Math.ceil(Math.sqrt(n)), step = n % 7919 ? 7919 : 7907
    return { hooks: range(0, n).map((i) => { const k = (i * step) % n; return [1000 * (k % side), 1000 * Math.floor(k / side)] }) }
  },
  same: (got, want, { hooks }) => Array.isArray(got) && got.length === hooks.length && new Set(got).size === got.length && got.every((i) => Number.isInteger(i) && i >= 0 && i < hooks.length) && isClean(got.map((i) => hooks[i])),
  approaches: [{ code: { js: `
function chainOrder(hooks) {
  let low = 0;
  hooks.forEach(([x, y], i) => {
    const [lowX, lowY] = hooks[low];
    if (y < lowY || (y === lowY && x < lowX)) low = i;   //@ low
  });
  const [cx, cy] = hooks[low];
  const turn = (i, j) =>                     // above 0: i is seen first
    (hooks[i][0] - cx) * (hooks[j][1] - cy) - (hooks[i][1] - cy) * (hooks[j][0] - cx);
  const reach = (i) => Math.abs(hooks[i][0] - cx) + hooks[i][1] - cy;

  const order = hooks.map((_, i) => i).filter((i) => i !== low);
  order.sort((i, j) => -turn(i, j) || reach(i) - reach(j));   //@ sort

  let start = order.length - 1;              //@ last
  while (turn(order[start - 1], order[order.length - 1]) === 0) start--;   //@ last
  return [low, ...order.slice(0, start), ...order.slice(start).reverse()];   //@ join
}
` } }],
}
