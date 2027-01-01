// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const turn = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
const name = (p) => `(${p[0]}, ${p[1]})`
const round = (list, look) => list.map((a, i) => [a, list[(i + 1) % list.length], ...(look ? [look] : [])])
const between = (a, b, p) => Math.min(a[0], b[0]) <= p[0] && p[0] <= Math.max(a[0], b[0]) && Math.min(a[1], b[1]) <= p[1] && p[1] <= Math.max(a[1], b[1])
function meet(a, b, c, d) {
  const [s, t, u, v] = [turn(a, b, c), turn(a, b, d), turn(c, d, a), turn(c, d, b)].map(Math.sign)
  return (s !== t && u !== v) || (!s && between(a, b, c)) || (!t && between(a, b, d)) || (!u && between(c, d, a)) || (!v && between(c, d, b))
}
function tangled(q) {
  const n = q.length
  for (let i = 0; i < n; i++) {
    const a = q[i], b = q[(i + 1) % n], c = q[(i + 2) % n]
    if ((a[0] === b[0] && a[1] === b[1]) || (turn(a, b, c) === 0 && (between(a, b, c) || between(b, c, a)))) return true
    for (let j = i + 2; j < n; j++) if ((j + 1) % n !== i && meet(a, b, q[j], q[(j + 1) % n])) return true
  }
  return false
}
export default {
  level: 'easy',
  call: {
    name: 'twiceArea',
    takes: { corners: { type: 'int[][]', label: 'Corner stones in order', min: -100000, max: 100000, least: 3, upTo: 50000, wide: 2, most: 10 } },
    gives: 'long',
    valid({ corners }) {
      if (corners.some((p) => p.length !== 2)) return 'Each corner needs exactly two numbers, x and y.'
      if (corners.length <= 60 && tangled(corners)) return 'The borders must not cross or touch each other. Name the corners in the order in which you walk past them.'
    },
  },
  examples: [
    { in: { corners: [[1, 2], [8, 0], [10, 6], [6, 3], [3, 7], [0, 4]] }, out: 67, why: 'The land covers 33.5 squares. At (6, 3) the border runs inwards, and what lies outside there does not count.' },
    { in: { corners: [[1, 1], [4, 6], [8, 3]] }, out: 29, why: 'A triangle with an area of 14.5. Here the walk goes with the clock. The area is not below zero because of that.' },
    { in: { corners: [[0, 0], [4, 0], [8, 0], [8, 3], [0, 3]] }, out: 48, why: 'A rectangle, 8 wide and 3 high. The stone at (4, 0) stands in the middle of a border and changes nothing.' },
  ],
  cases: [
    { name: 'The smallest triangle', in: { corners: [[4, 4], [5, 4], [4, 5]] } },
    { name: 'A splinter', in: { corners: [[0, 0], [3, 2], [5, 3]] } },
    { name: 'The largest square', in: { corners: [[-100000, -100000], [100000, -100000], [100000, 100000], [-100000, 100000]] } },
    { name: 'The largest square, with the clock', in: { corners: [[100000, 100000], [100000, -100000], [-100000, -100000], [-100000, 100000]] } },
    { name: 'All below zero', in: { corners: [[-9, -2], [-7, -8], [-2, -9], [-4, -5], [-1, -1]] } },
    { name: 'On both sides of height 0', in: { corners: [[-3, -4], [5, -2], [2, 1], [6, 5], [-2, 3], [0, 0]] } },
    { name: 'The first stone is in a dent', in: { corners: [[4, 3], [8, 8], [0, 8], [0, 0], [8, 0]] } },
    { name: 'A comb with three teeth', in: { corners: [[0, 0], [10, 0], [10, 9], [8, 2], [6, 9], [4, 2], [2, 9]] } },
    { name: 'Wound up like a snail', in: { corners: [[0, 0], [9, 0], [9, 9], [2, 9], [2, 4], [5, 4], [5, 6], [4, 6], [4, 7], [7, 7], [7, 2], [0, 2]] } },
    { name: 'A stone on every border', in: { corners: [[0, 2], [0, 0], [3, 0], [6, 0], [6, 2], [6, 4], [3, 4], [0, 4]] } },
  ],
  large: [1000, 50000],
  random(r, n) {
    if (n) {
      const list = range(0, n).map((i) => { const R = r.int(50000, 100000), w = (2 * Math.PI * i) / n; return [Math.round(R * Math.cos(w)), Math.round(R * Math.sin(w))] })
      return { corners: r.chance(0.5) ? list : list.reverse() }
    }
    for (;;) {
      const at = [r.int(-1, 7), r.int(-1, 5)], seen = new Map()
      for (const p of r.list(r.int(3, 9), () => [r.int(-2, 10), r.int(-2, 7)])) {
        const w = Math.atan2(p[1] - at[1], p[0] - at[0])
        if ((p[0] !== at[0] || p[1] !== at[1]) && ![...seen.keys()].some((x) => Math.abs(x - w) < 1e-9)) seen.set(w, p)
      }
      const list = [...seen].sort((a, b) => a[0] - b[0]).map(([, p]) => p)
      if (list.length < 3 || tangled(list)) continue
      const start = r.int(0, list.length - 1), corners = [...list.slice(start), ...list.slice(0, start)]
      return { corners: r.chance(0.5) ? corners : corners.reverse() }
    }
  },
  worst(n) {
    const step = Math.max(1, Math.floor(200000 / (n - 1)))
    return { corners: [[-100000, -100000], [100000, -100000], ...range(0, n - 2).map((i) => [100000 - step * (i + 1), i % 2 ? -99990 : 100000])] }
  },
  approaches: [{ code: { js: `
function twiceArea(corners) {
  const [x, y] = corners[0];                       //@ start
  let total = 0;                                   //@ start
  for (let i = 1; i < corners.length - 1; i++) {
    const [bx, by] = corners[i], [cx, cy] = corners[i + 1];
    total += (bx - x) * (cy - y) - (by - y) * (cx - x);   //@ triangle
  }
  return Math.abs(total);                          //@ end
}
` } }],
}
