// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const turn = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) || 0
const name = (p) => `(${p[0]}, ${p[1]})`
const between = (a, b, v) => (v - a) * (v - b) <= 0
const onSide = (a, b, p) => turn(a, b, p) === 0 && between(a[0], b[0], p[0]) && between(a[1], b[1], p[1])
function meet(a, b, c, d) {
  const [s, t, u, v] = [turn(a, b, c), turn(a, b, d), turn(c, d, a), turn(c, d, b)].map(Math.sign)
  return (s !== t && u !== v) || onSide(a, b, c) || onSide(a, b, d) || onSide(c, d, a) || onSide(c, d, b)
}
function tangled(q) {
  const n = q.length
  for (let i = 0; i < n; i++) {
    const a = q[i], b = q[(i + 1) % n], c = q[(i + 2) % n]
    if ((a[0] === b[0] && a[1] === b[1]) || onSide(a, b, c) || onSide(b, c, a)) return true
    for (let j = i + 2; j < n; j++) if ((j + 1) % n !== i && meet(a, b, q[j], q[(j + 1) % n])) return true
  }
  return false
}
const frame = (q) => { const x = q.map((p) => p[0]), y = q.map((p) => p[1]); return { l: Math.min(...x), r: Math.max(...x), low: Math.min(...y), top: Math.max(...y) } }
function level(q, y) {
  const { l, r } = frame(q), points = [...q], find = (p) => { const i = points.findIndex((c) => c[0] === p[0] && c[1] === p[1]); return i < 0 ? points.push(p) - 1 : i }
  const corner = (x) => q.some((c) => c[0] === x && c[1] === y)
  const ends = [find([corner(l) ? l : l - 1, y]), find([corner(r) ? r : r + 1, y])], own = q.map((_, i) => [i, (i + 1) % q.length])
  return { points, shape: q.map((_, i) => i), lines: [...own.filter(([a, b]) => !(ends.includes(a) && ends.includes(b))), [...ends, 'now']], tone: { gone: ends.filter((i) => i >= q.length) } }
}
export default {
  level: 'medium',
  call: {
    name: 'treesInside',
    takes: { corners: { type: 'int[][]', label: 'Corners of the field', min: -20000, max: 20000, least: 3, upTo: 500, wide: 2, most: 8 } },
    gives: 'int',
    valid({ corners }) {
      if (corners.some((p) => p.length !== 2)) return 'Every corner needs exactly two numbers, x and y.'
      if (tangled(corners)) return 'The fence must not cross or touch itself. Name the corners in the order in which you walk along it.'
    },
  },
  examples: [
    { in: { corners: [[1, 0], [7, 0], [8, 4], [4, 2], [0, 4]] }, out: 15, why: 'The area is 20, but places on the fence stay empty. (6, 3) is one of them: a side runs exactly over it.' },
    { in: { corners: [[0, 0], [0, 3], [5, 3], [5, 0]] }, out: 8, why: 'Four columns with two places each. This time the corners are given with the clock.' },
    { in: { corners: [[0, 0], [5, 2], [3, 1]] }, out: 0, why: 'A thin field can have no whole place inside at all.' },
  ],
  cases: [
    { name: 'The smallest triangle', in: { corners: [[0, 0], [1, 0], [0, 1]] } },
    { name: 'One tree in the middle', in: { corners: [[2, 0], [4, 2], [2, 4], [0, 2]] } },
    { name: 'Corners in the middle of a side', in: { corners: [[0, 0], [2, 0], [5, 0], [5, 4], [3, 4], [0, 4]] } },
    { name: 'A dent that comes from below', in: { corners: [[0, 0], [4, 3], [8, 0], [8, 5], [0, 5]] } },
    { name: 'All below zero, with the clock', in: { corners: [[-9, -8], [-7, -1], [-1, -3], [-4, -4], [-2, -9]] } },
    { name: 'Stairs', in: { corners: [[0, 0], [6, 0], [6, 2], [4, 2], [4, 4], [2, 4], [2, 6], [0, 6]] } },
    { name: 'Long slanted sides over whole places', in: { corners: [[-60, -40], [60, 40], [60, 50], [-60, 70]] } },
    { name: 'A spiral', in: { corners: [[0, 0], [9, 0], [9, 8], [2, 8], [2, 3], [6, 3], [6, 5], [4, 5], [4, 6], [7, 6], [7, 2], [0, 2]] } },
  ],
  large: [40, 500],
  random(r, n) {
    if (n) {
      const list = range(0, n).map((i) => { const far = n > 60 ? r.int(9000, 20000) : r.int(100, 200), w = (2 * Math.PI * i) / n; return [Math.round(far * Math.cos(w)), Math.round(far * Math.sin(w))] })
      return { corners: r.chance(0.5) ? list : list.reverse() }
    }
    for (;;) {
      const at = [r.int(1, 8), r.int(1, 6)], seen = []
      for (const p of r.list(r.int(3, 8), () => [r.int(0, 9), r.int(0, 7)])) {
        const w = Math.atan2(p[1] - at[1], p[0] - at[0])
        if ((p[0] !== at[0] || p[1] !== at[1]) && !seen.some((s) => Math.abs(s[0] - w) < 1e-9)) seen.push([w, p])
      }
      const list = seen.sort((a, b) => a[0] - b[0]).map((s) => s[1])
      if (list.length < 3 || tangled(list)) continue
      return { corners: r.chance(0.5) ? list : list.reverse() }
    }
  },
  worst(n) {
    const k = n === 500 ? 80 : 1, left = -Math.floor(((n - 2) * k) / 2), low = -Math.floor((n * k) / 2), tooth = Math.max(1, Math.floor(n / 10))
    return { corners: [[left, low + n * k], [left + (n - 2) * k, low + n * k], ...range(0, n - 2).map((i) => [left + (n - 3 - i) * k, low + (i % 2 ? tooth * k : 0)])] }
  },
  approaches: [{ code: { js: `
const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));

function treesInside(corners) {
  let area = 0;                              // counted twice   //@ start
  let fence = 0;                             //@ start
  for (let i = 0; i < corners.length; i++) {
    const [ax, ay] = corners[i], [bx, by] = corners[(i + 1) % corners.length];
    area += ax * by - bx * ay;               //@ area
    fence += gcd(Math.abs(bx - ax), Math.abs(by - ay));         //@ fence
  }
  return (Math.abs(area) - fence + 2) / 2;   //@ end
}
` } }],
}
