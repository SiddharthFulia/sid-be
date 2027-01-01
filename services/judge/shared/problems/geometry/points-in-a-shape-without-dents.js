// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const turn = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) || 0
const name = (p) => `(${p[0]}, ${p[1]})`
const gcd = (a, b) => (b ? gcd(b, a % b) : a)
function outline(points) {
  const list = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const half = (row) => { const out = []; for (const p of row) { while (out.length > 1 && turn(out.at(-2), out.at(-1), p) <= 0) out.pop(); out.push(p) } return out.slice(0, -1) }
  return [...half(list), ...half(list.reverse())]
}
function roundRoof(n) {
  const quarter = Math.max(1, Math.round(n / 4)), ways = [[1, 0]]
  for (let far = 1; ways.length < quarter * 1.4 + 3; far++) for (let q = 1; q <= far; q++) if (gcd(far, q) === 1) ways.push([far, q], ...(far > q ? [[q, far]] : []))
  let some = ways.sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2).slice(0, quarter).sort((a, b) => a[1] * b[0] - b[1] * a[0])
  const all = []
  for (let k = 0; k < 4; k++) { all.push(...some); some = some.map(([x, y]) => [-y, x]) }
  let at = [0, 0]
  const corners = all.map(([x, y]) => (at = [at[0] + x, at[1] + y])), xs = corners.map((p) => p[0]), ys = corners.map((p) => p[1])
  const low = (v) => v.reduce((a, b) => (b < a ? b : a)), mid = [low(xs), low(ys)].map((v, k) => v - Math.round(low([xs, ys][k].map((u) => -u)) + v) / 2).map(Math.round)
  const grow = Math.floor(9000000 / corners.reduce((a, p) => Math.max(a, Math.abs(p[0] - mid[0]), Math.abs(p[1] - mid[1])), 1))
  return corners.map((p) => [(p[0] - mid[0]) * grow, (p[1] - mid[1]) * grow])
}
export default {
  level: 'medium',
  sections: ['binary-search'],
  call: {
    name: 'hitsRoof',
    takes: {
      corners: { type: 'int[][]', label: 'Corners of the roof', min: -10000000, max: 10000000, least: 3, upTo: 50000, wide: 2, most: 9 },
      drops: { type: 'int[][]', label: 'Places of the drops', min: -10000000, max: 10000000, least: 1, upTo: 50000, wide: 2, most: 4 },
    },
    gives: 'bool[]',
    valid({ corners, drops }) {
      if ([...corners, ...drops].some((p) => p.length !== 2)) return 'Every place needs exactly two numbers, x and y.'
      const n = corners.length
      if (corners.some((p, i) => turn(p, corners[(i + 1) % n], corners[(i + 2) % n]) <= 0) || corners.some((p, i) => i > 0 && i < n - 1 && turn(corners[0], p, corners[i + 1]) <= 0)) return 'The roof needs corners in the order against the clock, without a dent and without three in one line.'
    },
  },
  examples: [
    { in: { corners: [[1, 2], [4, 0], [8, 1], [9, 5], [6, 8], [2, 7]], drops: [[5, 4], [8, 7], [9, 5], [1, 0]] }, out: [true, false, true, false], why: '(8, 7) falls just past the slanted side at the upper right. (9, 5) hits a corner, and the rim counts.' },
    { in: { corners: [[0, 0], [7, 0], [0, 7]], drops: [[3, 4], [4, 4], [0, 5]] }, out: [true, false, true], why: 'The sides are the two axes and the line x + y = 7. At (4, 4) the sum is 8.' },
    { in: { corners: [[2, 2], [7, 2], [7, 6], [2, 6]], drops: [[9, 2], [2, 8], [2, 2]] }, out: [false, false, true], why: 'The first two lie on the lines of two sides, but beyond their ends.' },
  ],
  cases: [
    { name: 'Every corner of a triangle', in: { corners: [[1, 1], [8, 3], [4, 9]], drops: [[1, 1], [8, 3], [4, 9], [4, 4]] } },
    { name: 'Behind the first corner', in: { corners: [[3, 3], [9, 4], [8, 9], [4, 8]], drops: [[2, 2], [3, 2], [2, 3], [0, 0]] } },
    { name: 'On the first and last side, and beyond', in: { corners: [[2, 1], [5, 1], [8, 4], [5, 8], [2, 5]], drops: [[4, 1], [7, 1], [2, 4], [2, 7]] } },
    { name: 'Before the first and after the last side', in: { corners: [[2, 2], [6, 2], [8, 5], [6, 8], [2, 8]], drops: [[4, 1], [1, 5], [7, 3], [7, 7]] } },
    { name: 'One step beside a long side', in: { corners: [[-10000000, -10000000], [10000000, 9999999], [-9999999, 10000000]], drops: [[0, 0], [0, -1], [1, 0], [10000000, 10000000]] } },
    { name: 'A narrow strip of glass', in: { corners: [[0, 0], [9, 8], [9, 9], [1, 2]], drops: [[5, 5], [5, 4], [4, 5], [8, 8]] } },
    { name: 'Inside the box, past the corners', in: { corners: [[4, 0], [8, 4], [4, 8], [0, 4]], drops: [[1, 1], [7, 1], [7, 7], [6, 6]] } },
    { name: 'One drop beside a tiny roof', in: { corners: [[0, 0], [1, 0], [0, 1]], drops: [[1, 1]] } },
    { name: 'A flat triangle, drops below it', in: { corners: [[0, 1], [9, 1], [5, 3]], drops: [[5, 0], [5, 2], [4, 1], [4, 0]] } },
    { name: 'A long roof with corners at one end', in: { corners: [[0, 0], [9, 3], [9, 4], [8, 5], [1, 2]], drops: [[4, 1], [4, 2], [4, 4], [6, 4]] } },
    { name: 'Far behind the first corner', in: { corners: [[0, 0], [5, 0], [0, 5]], drops: [[-10000000, -10000000]] } },
  ],
  large: [1000, 50000],
  random(r, n) {
    if (n) {
      const corners = roundRoof(n), at = r.int(0, corners.length - 1), turned = [...corners.slice(at), ...corners.slice(0, at)]
      return { corners: turned, drops: r.list(n, (i) => {
        const p = r.pick(corners)
        return i % 3 ? [r.int(-9000000, 9000000), r.int(-9000000, 9000000)] : i % 2 ? [p[0], p[1]] : [p[0] + r.int(-60, 60), p[1] + r.int(-60, 60)]
      }) }
    }
    for (;;) {
      const corners = outline(r.list(r.int(4, 11), () => [r.int(0, 9), r.int(0, 9)]))
      if (corners.length < 3 || corners.length > 9) continue
      const at = r.int(0, corners.length - 1)
      return { corners: [...corners.slice(at), ...corners.slice(0, at)], drops: r.list(r.int(2, 4), () => (r.chance(0.1) ? r.pick(corners) : [r.int(0, 9), r.int(0, 9)])) }
    }
  },
  worst: (n) => ({ corners: roundRoof(n), drops: range(0, n).map((i) => [((i * 7919) % 8000001) - 4000000, ((i * 104729) % 8000009) - 4000000]) }),
  approaches: [{ code: { js: `
function turn(a, b, p) {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
}

function hitsRoof(corners, drops) {
  const n = corners.length, tip = corners[0];     //@ fan
  return drops.map((p) => {
    if (turn(tip, corners[1], p) < 0 || turn(tip, corners[n - 1], p) > 0) {  //@ border
      return false;                          //@ outside
    }
    let lo = 1, hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;            //@ halve
      if (turn(tip, corners[mid], p) >= 0) lo = mid;   //@ up halve
      else hi = mid;                         //@ down
    }
    return turn(corners[lo], corners[hi], p) >= 0;     //@ rim
  });
}
` } }],
}
