// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (p) => `(${p[0]}, ${p[1]})`
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a))
function map({ a, b, points }, out, extra = {}) {
  const at = { good: [], bad: [], kept: [0, 1] }
  out.forEach((s, i) => at[s > 0 ? 'good' : s < 0 ? 'bad' : 'kept'].push(i + 2))
  for (const [tone, list] of Object.entries(extra.tone ?? {})) {
    for (const k of Object.keys(at)) at[k] = at[k].filter((i) => !list.includes(i))
    at[tone] = [...(at[tone] ?? []), ...list]
  }
  return { points: [a, b, ...points, ...(extra.points ?? [])], lines: [[0, 1, 'now'], ...(extra.lines ?? [])], ...(extra.shape ? { shape: extra.shape } : {}), tone: at }
}
export default {
  level: 'easy',
  call: {
    name: 'banks',
    takes: {
      a: { type: 'int[]', label: 'The water comes from', min: -30000000, max: 30000000, least: 2, upTo: 2, most: 2 },
      b: { type: 'int[]', label: 'and flows towards', min: -30000000, max: 30000000, least: 2, upTo: 2, most: 2 },
      points: { type: 'int[][]', label: 'Places of the houses', min: -30000000, max: 30000000, least: 1, upTo: 50000, wide: 2, most: 8 },
    },
    gives: 'int[]',
    valid({ a, b, points }) {
      if (a.length !== 2 || b.length !== 2 || points.some((p) => p.length !== 2)) return 'Every place needs exactly two numbers, x and y.'
      if (a[0] === b[0] && a[1] === b[1]) return 'The canal needs two different places, otherwise it has no direction.'
    },
  },
  examples: [
    { in: { a: [1, 1], b: [9, 5], points: [[2, 4], [5, 3], [7, 1], [11, 6], [6, 6]] }, out: [1, 0, -1, 0, 1], why: '(5, 3) lies on the canal. (11, 6) lies on the line past b, and that counts too. The other three are beside it.' },
    { in: { a: [6, 2], b: [1, 2], points: [[3, 5], [3, 0]] }, out: [-1, 1], why: 'The water flows to the left of the map. Seen in this direction, the upper bank is the right one.' },
    { in: { a: [4, 0], b: [4, 7], points: [[1, 3], [4, 9], [6, 3]] }, out: [1, 0, -1], why: 'Here the canal runs straight up. The left bank has the smaller x.' },
  ],
  cases: [
    { name: 'Straight down', in: { a: [3, 8], b: [3, 2], points: [[1, 5], [3, 0], [7, 5]] } },
    { name: 'Down and to the left', in: { a: [8, 7], b: [2, 3], points: [[5, 2], [5, 5], [5, 8], [-1, 1]] } },
    { name: 'Level, to the right', in: { a: [0, 4], b: [9, 4], points: [[4, 4], [4, 5], [4, 3]] } },
    { name: 'The ends themselves', in: { a: [1, 0], b: [6, 1], points: [[1, 0], [6, 1]] } },
    { name: 'A slope of one third', in: { a: [1, 0], b: [4, 1], points: [[7, 2], [10, 3], [-2, -1], [7, 3]] } },
    { name: 'A few kilometres long', in: { a: [0, 0], b: [60000, 60000], points: [[10000, 50000], [50000, 10000], [50000, 50000]] } },
    { name: 'Below zero', in: { a: [-6, -1], b: [-2, -7], points: [[-4, -4], [-7, -4], [-1, -4], [0, -10]] } },
    { name: 'A height that is not whole', in: { a: [0, 0], b: [7, -5], points: [[3, -2], [3, -3], [4, -3], [4, -2], [-3, 2], [-3, 3]] } },
    { name: 'One step beside a very long line', in: { a: [-30000000, -30000000], b: [30000000, 29999999], points: [[0, 0], [0, -1], [29999999, 29999998], [29999999, 29999999]] } },
    { name: 'A single house, far away', in: { a: [0, 0], b: [0, 1], points: [[-30000000, -30000000]] } },
  ],
  large: [1000, 50000],
  random(r, n) {
    const top = n ? 30000000 : 6, near = n ? 15000000 : 6, a = [r.int(-near, near), r.int(-near, near)]
    let d = [0, 0]
    while (!d[0] && !d[1]) d = r.chance(0.15) ? [0, r.pick([-1, 1]) * r.int(1, 4)] : n ? [r.int(-99, 99), r.int(-99, 99)] : [r.int(-7, 7), r.int(-5, 5)]
    const g = gcd(d[0], d[1]), inside = (p) => Math.abs(p[0]) <= Math.max(top, 14) && Math.abs(p[1]) <= Math.max(top, 14)
    // The direction as small whole steps, so that many houses can lie on the line or one step beside it.
    const step = [d[0] / g, d[1] / g], long = n ? r.int(1000, 100000) : g, b = [a[0] + step[0] * long, a[1] + step[1] * long]
    const points = r.list(n || r.int(1, 6), () => {
      const k = n ? r.int(-600000, 600000) : r.int(-2, 3), on = [a[0] + step[0] * k, a[1] + step[1] * k + (r.chance(0.5) ? r.int(-1, 1) : 0)]
      return r.chance(0.6) && inside(on) ? on : [r.int(-top, top), r.int(-top, top)]
    })
    return inside(b) ? { a, b, points } : { a: b.map((v, i) => a[i] - step[i]), b: a, points }
  },
  worst: (n) => ({ a: [30000000, 29999999], b: [-30000000, -30000000], points: range(0, n).map((i) => { const x = 30000000 - i * 7; return [x, x - (i % 3)] }) }),
  approaches: [{ code: { js: `
function banks(a, b, points) {
  const dx = b[0] - a[0], dy = b[1] - a[1];      //@ way
  const sides = [];
  for (const [px, py] of points) {
    const turn = dx * (py - a[1]) - dy * (px - a[0]);   //@ turn
    sides.push(turn > 0 ? 1 : turn < 0 ? -1 : 0);   //@ side
  }
  return sides;                                  //@ end
}
` } }],
}
