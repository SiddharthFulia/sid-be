// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const turn = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) || 0
const name = (p) => `(${p[0]}, ${p[1]})`
const between = (a, b, p) => (p[0] - a[0]) * (p[0] - b[0]) <= 0 && (p[1] - a[1]) * (p[1] - b[1]) <= 0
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
    name: 'waterOnTheRight',
    takes: { stones: { type: 'int[][]', label: 'Stones in order', min: -100000, max: 100000, least: 3, upTo: 50000, wide: 2, most: 9 } },
    gives: 'bool',
    valid({ stones }) {
      if (stones.some((p) => p.length !== 2)) return 'Every stone needs exactly two numbers, x and y.'
      if (stones.length <= 60 && tangled(stones)) return 'The path must not cross or touch itself. Name the stones in the order in which you walk past them.'
    },
  },
  examples: [
    { in: { stones: [[3, 6], [6, 5], [9, 6], [12, 8], [6, 0], [0, 8]] }, out: true, why: 'Along the bay to the right, down to (6, 0) and up again: that is with the clock, although three of the six turns go left.' },
    { in: { stones: [[1, 1], [7, 2], [4, 6]] }, out: false, why: 'To the right, up and back. The lake is on the left hand all the time.' },
    { in: { stones: [[4, 0], [0, 0], [0, 4], [8, 4], [8, 0]] }, out: true, why: 'Along the lower side to the left, up, to the right and down again. At the first stone the path does not turn.' },
  ],
  cases: [
    { name: 'The first stone on an upright left shore', in: { stones: [[0, 3], [0, 7], [6, 5], [0, 0]] } },
    { name: 'The first stone on a level lower shore', in: { stones: [[7, 0], [3, 0], [0, 0], [2, 6], [9, 0]] } },
    { name: 'The long upper shore comes last', in: { stones: [[9, 9], [9, 5], [5, 5], [0, 5], [0, 9]] } },
    { name: 'Wound up like a snail', in: { stones: [[0, 0], [9, 0], [9, 9], [2, 9], [2, 4], [5, 4], [5, 6], [4, 6], [4, 7], [7, 7], [7, 2], [0, 2]] } },
    { name: 'Two lowest tips and a bay between them', in: { stones: [[9, 8], [8, 0], [5, 6], [1, 0], [0, 7]] } },
    { name: 'All below zero, against the clock', in: { stones: [[-2, -9], [-1, -1], [-5, -4], [-9, -2], [-8, -7]] } },
    { name: 'A very long and thin lake', in: { stones: [[-100000, -100000], [99999, 100000], [100000, 99999]] } },
    { name: 'A star with three tips', in: { stones: [[5, 9], [6, 4], [10, 0], [5, 2], [0, 0], [4, 4]] } },
    { name: 'A round bay', in: { stones: [[0, 6], [2, 3], [4, 2], [6, 2], [8, 3], [10, 6], [10, 0], [0, 0]] } },
    { name: 'Wide shores, the lower one is level', in: { stones: [[0, -100000], [-100000, -100000], [-90000, 60000], [0, 80000], [100000, 90000], [70000, -100000]] } },
  ],
  large: [1000, 50000],
  random(r, n) {
    if (n) {
      const list = range(0, n).map((i) => { const far = r.int(50000, 100000), w = (2 * Math.PI * i) / n; return [Math.round(far * Math.cos(w)), Math.round(far * Math.sin(w))] })
      return { stones: r.chance(0.5) ? list : list.reverse() }
    }
    for (;;) {
      const at = [r.int(1, 8), r.int(-1, 5)], seen = []
      for (const p of r.list(r.int(3, 9), () => [r.int(0, 9), r.chance(0.3) ? 0 : r.int(0, 8)])) {
        const w = Math.atan2(p[1] - at[1], p[0] - at[0])
        if ((p[0] !== at[0] || p[1] !== at[1]) && !seen.some((s) => Math.abs(s[0] - w) < 1e-9)) seen.push([w, p])
      }
      const list = seen.sort((a, b) => a[0] - b[0]).map((s) => s[1])
      if (list.length < 3 || tangled(list)) continue
      const start = r.int(0, list.length - 1), stones = [...list.slice(start), ...list.slice(0, start)]
      return { stones: r.chance(0.5) ? stones : stones.reverse() }
    }
  },
  worst(n) {
    const step = Math.max(1, Math.floor(200000 / (n - 1)))
    return { stones: [[-100000, 100000], [100000, 100000], ...range(0, n - 2).map((i) => [100000 - step * (i + 1), i % 2 ? 99990 : -100000])] }
  },
  approaches: [{ code: { js: `
function waterOnTheRight(stones) {
  const n = stones.length;
  let low = 0;                               //@ start
  for (let i = 1; i < n; i++) {
    const [x, y] = stones[i], [lowX, lowY] = stones[low];
    if (y < lowY || (y === lowY && x < lowX)) {   //@ compare
      low = i;                               //@ lower
    }
  }
  const [ax, ay] = stones[(low + n - 1) % n];   //@ corner
  const [bx, by] = stones[low];
  const [cx, cy] = stones[(low + 1) % n];    //@ corner
  return (bx - ax) * (cy - by) - (by - ay) * (cx - bx) < 0;   //@ turn
}
` } }],
}
