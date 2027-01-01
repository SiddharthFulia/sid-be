// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const turn = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
const name = (p) => `(${p[0]}, ${p[1]})`
const round = (n) => range(0, n).map((i) => [i, (i + 1) % n])
const gcd = (a, b) => (b ? gcd(b, a % b) : a)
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
function roundHall(n) {
  const half = Math.floor(n / 2), ways = [[1, 0], [0, 1]]
  for (let far = 1; ways.length < half * 1.3 + 4; far++) for (let q = 1; q <= far; q++) if (gcd(far, q) === 1) ways.push([far, q], [-far, q], ...(far > q ? [[q, far], [-q, far]] : []))
  const list = ways.sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2).slice(0, half).sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]))
  const extra = n % 2 ? [list[0]] : [], back = list.map(([x, y], i) => (n % 2 && !i ? [-2 * x, -2 * y] : [-x, -y]))
  let at = [0, 0]
  const corners = [...extra, ...list, ...back].map(([x, y]) => (at = [at[0] + x, at[1] + y]))
  const xs = corners.map((p) => p[0]), ys = corners.map((p) => p[1]), low = [xs, ys].map((v) => v.reduce((a, b) => (b < a ? b : a))), high = [xs, ys].map((v) => v.reduce((a, b) => (b > a ? b : a)))
  const grow = Math.floor(19000000 / Math.max(high[0] - low[0], high[1] - low[1])), mid = [0, 1].map((k) => Math.round((low[k] + high[k]) / 2))
  return corners.map((p) => [(p[0] - mid[0]) * grow, (p[1] - mid[1]) * grow])
}
export default {
  level: 'easy',
  call: {
    name: 'hasDent',
    takes: { corners: { type: 'int[][]', label: 'Corners in order', min: -10000000, max: 10000000, least: 3, upTo: 10000, wide: 2, most: 10 } },
    gives: 'bool',
    valid({ corners }) {
      if (corners.some((p) => p.length !== 2)) return 'Each corner needs exactly two numbers, x and y.'
      if (corners.length <= 60 && tangled(corners)) return 'The walls must not cross or touch each other. Name the corners in the order in which you walk past them.'
    },
  },
  examples: [
    { in: { corners: [[0, 0], [5, 0], [10, 0], [10, 7], [6, 3], [2, 7]] }, out: true, why: 'The corner at (6, 3) points into the hall. Whoever stands at (2, 7) is not seen from (10, 7).' },
    { in: { corners: [[0, 0], [0, 4], [0, 6], [7, 6], [9, 1]] }, out: false, why: 'This walk goes with the clock, so it turns right all the time. At (0, 4) it goes straight on, and that is no dent.' },
    { in: { corners: [[4, 3], [8, 0], [6, 8], [0, 4]] }, out: true, why: 'Here the dent is at the very first corner. To see it you need the last corner and the second one.' },
  ],
  cases: [
    { name: 'A triangle', in: { corners: [[0, 0], [7, 2], [3, 6]] } },
    { name: 'The dent is at the last corner', in: { corners: [[8, 1], [5, 9], [0, 0], [4, 2]] } },
    { name: 'With the clock, dent at the start', in: { corners: [[5, 4], [1, 0], [3, 9], [9, 6]] } },
    { name: 'Straight on at the first two corners', in: { corners: [[2, 0], [4, 0], [6, 0], [6, 5], [0, 5], [0, 0]] } },
    { name: 'A plus sign', in: { corners: [[3, 0], [6, 0], [6, 3], [9, 3], [9, 6], [6, 6], [6, 9], [3, 9], [3, 6], [0, 6], [0, 3], [3, 3]] } },
    { name: 'A straight corner first, then a dent', in: { corners: [[4, 0], [8, 0], [8, 8], [4, 5], [0, 8], [0, 0]] } },
    { name: 'Two straight corners first, then a dent', in: { corners: [[3, 0], [6, 0], [9, 0], [9, 6], [5, 2], [0, 6], [0, 0]] } },
    { name: 'One step inwards in the largest hall', in: { corners: [[-10000000, -10000000], [10000000, -10000000], [10000000, 10000000], [1, 9999999], [-10000000, 10000000]] } },
    { name: 'A large hall with slanted walls', in: { corners: [[-10000000, -10000000], [9000000, -9500000], [10000000, 10000000], [-8000000, 9000000]] } },
    { name: 'With the clock, a straight corner first', in: { corners: [[-9, -5], [-9, -2], [-2, -2], [-6, -5], [-2, -8], [-9, -8]] } },
    { name: 'A square, with the clock', in: { corners: [[0, 0], [0, 5], [5, 5], [5, 0]] } },
  ],
  large: [1000, 10000],
  random(r, n) {
    let list
    if (n) {
      // One corner is turned inwards. It moves to the other side of the line between its neighbours.
      list = roundHall(n)
      const i = r.int(1, n - 2), [a, b, c] = [list[i - 1], list[i], list[i + 1]]
      list[i] = [a[0] + c[0] - b[0], a[1] + c[1] - b[1]]
    } else for (;;) {
      const at = [r.int(-1, 7), r.int(-1, 5)], seen = new Map()
      for (const p of r.list(r.int(3, 9), () => [r.int(-2, 10), r.int(-2, 7)])) {
        const w = Math.atan2(p[1] - at[1], p[0] - at[0])
        if ((p[0] !== at[0] || p[1] !== at[1]) && ![...seen.keys()].some((x) => Math.abs(x - w) < 1e-9)) seen.set(w, p)
      }
      list = [...seen].sort((a, b) => a[0] - b[0]).map(([, p]) => p)
      // In half of the halls every dent is left out, corners in a straight wall stay.
      if (r.chance(0.5)) for (let i = 0, still = 0; still <= list.length && list.length > 2; i++) {
        const k = list.length, j = i % k
        if (turn(list[(j + k - 1) % k], list[j], list[(j + 1) % k]) < 0) { list.splice(j, 1); still = 0 } else still++
      }
      if (list.length > 2 && !tangled(list)) break
    }
    const start = r.int(0, list.length - 1), corners = [...list.slice(start), ...list.slice(0, start)]
    return { corners: r.chance(0.5) ? corners : corners.reverse() }
  },
  worst: (n) => ({ corners: roundHall(n) }),
  approaches: [{ code: { js: `
function turn(a, b, p) {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
}

function hasDent(corners) {
  const n = corners.length;
  let left = false, right = false;
  for (let i = 0; i < n; i++) {
    const before = corners[(i + n - 1) % n], after = corners[(i + 1) % n];
    const t = turn(before, corners[i], after);     //@ look
    if (t > 0) left = true;                        //@ note
    if (t < 0) right = true;                       //@ note
    if (left && right) return true;                //@ both
  }
  return false;                                    //@ none
}
` } }],
}
