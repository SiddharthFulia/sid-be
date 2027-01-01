// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (p) => `(${p[0]}, ${p[1]})`
export default {
  level: 'hard',
  call: {
    name: 'canCut',
    takes: {
      berries: { type: 'int[][]', label: 'Blueberries', min: -30000000, max: 30000000, least: 1, upTo: 5000, wide: 2, most: 6 },
      nuts: { type: 'int[][]', label: 'Nuts', min: -30000000, max: 30000000, least: 1, upTo: 5000, wide: 2, most: 6 },
    },
    gives: 'bool',
    valid({ berries, nuts }) { if ([...berries, ...nuts].some((p) => p.length !== 2)) return 'Every place needs exactly two numbers, x and y.' },
  },
  examples: [
    { in: { berries: [[1, 5], [6, 3], [3, 2], [7, 0]], nuts: [[9, 3], [7, 5], [6, 8], [3, 6]] }, out: true, why: 'A cut from (0, 6) to (10, 2) leaves all blueberries below it and all nuts above. No level or upright cut would do.' },
    { in: { berries: [[1, 1], [7, 6]], nuts: [[2, 6], [8, 2]] }, out: false, why: 'The straight way between the berries crosses the one between the nuts. So every cut that parts the nuts from one berry leaves the other one with them.' },
    { in: { berries: [[0, 1], [6, 4]], nuts: [[4, 3], [2, 6]] }, out: false, why: 'The nut at (4, 3) lies exactly between the berries. A knife that parts them would have to touch it.' },
    { in: { berries: [[2, 2], [3, 3]], nuts: [[5, 5], [8, 8]] }, out: true, why: 'All four lie on one line, but not mixed. The cut goes across this line at (4, 4).' },
  ],
  cases: [
    { name: 'One berry far away from the others', in: { berries: [[0, 0], [1, 0], [2, 0], [0, 9]], nuts: [[3, 0], [4, 0], [3, 1]] } },
    { name: 'A nut lies on the only berry', in: { berries: [[5, 2]], nuts: [[5, 2]] } },
    { name: 'On one line, one nut among the berries', in: { berries: [[0, 1], [4, 3]], nuts: [[8, 5], [2, 2]] } },
    { name: 'Two bars that cross', in: { berries: [[0, 3], [9, 4], [0, 4], [9, 3]], nuts: [[4, 0], [5, 7], [5, 0], [4, 7]] } },
    { name: 'All berries inside the ring of nuts', in: { berries: [[4, 4], [5, 3], [4, 3]], nuts: [[0, 0], [9, 1], [8, 8], [1, 7]] } },
    { name: 'One above the other in one column', in: { berries: [[1, 5], [4, 0], [4, 2]], nuts: [[4, 4], [4, 6], [8, 1]] } },
    { name: 'The outlines touch in one place', in: { berries: [[0, 0], [4, 4], [0, 6]], nuts: [[4, 4], [9, 1], [8, 7]] } },
    { name: 'A nut on the edge of the berries', in: { berries: [[1, 0], [7, 6], [1, 6]], nuts: [[4, 3], [8, 1]] } },
    { name: 'A hair between two long rows', in: { berries: [[-30000000, -30000000], [-21000000, 25000001], [-29999999, 7], [29999999, 30000000]], nuts: [[25000001, -13000003], [-29999999, -30000000], [30000000, 30000000], [29000003, 11]] } },
    { name: 'The hair is closed', in: { berries: [[-30000000, -30000000], [29999999, 30000000], [29999998, 29999997]], nuts: [[-29999999, -30000000], [30000000, 30000000]] } },
  ],
  large: [60, 5000],
  random(r, n) {
    const m = n ?? 0, top = n ? 30000000 : 9, low = n ? -top : 0, berries = [], nuts = []
    const need = [n ?? r.int(1, 5), n ?? r.int(1, 5)], place = () => [r.int(low, top), r.int(low, n ? top : 7)]
    if (!n && r.chance(0.4)) return { berries: r.list(need[0], place), nuts: r.list(need[1], place) }
    // A slanted line parts them, and in some inputs one of them has got onto the other side
    const a = r.int(-9, 9), b = r.pick([-7, -4, -2, 1, 3, 5, 8]), at = n ? [0, 0] : [r.int(3, 6), r.int(2, 5)]
    for (let tries = 0; (berries.length < need[0] || nuts.length < need[1]) && tries < 60 + 40 * m; tries++) {
      const p = place(), s = a * (p[0] - at[0]) + b * (p[1] - at[1]), list = s < 0 ? berries : nuts
      if (s !== 0 && list.length < need[s < 0 ? 0 : 1]) list.push(p)
    }
    if (!berries.length) berries.push(at)
    if (!nuts.length) nuts.push(at)
    if (n && r.chance(0.5)) berries[r.int(0, berries.length - 1)] = nuts[r.int(0, nuts.length - 1)]
    return { berries, nuts }
  },
  worst(n) {
    if (n >= 1000) { const ring = (x) => range(0, n).map((i) => { const w = (2 * Math.PI * i) / n; return [x + Math.round(14000000 * Math.cos(w)), Math.round(14000000 * Math.sin(w))] }); return { berries: ring(-13999000), nuts: ring(13999000) } }
    const h = Math.floor(n / 2), far = 2 * h * h + 10
    return { berries: range(0, n).map((i) => (i === n - 1 ? [0, far + Math.floor((h * h) / 2)] : [1000 * (i - h), -far - (i - h) ** 2])), nuts: range(0, n).map((i) => [1000 * (i - h), far + (i - h) ** 2]) }
  },
  approaches: [{ code: { js: `
function canCut(berries, nuts) {
  const turn = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  const ahead = (a, b, p) => (b[0] - a[0]) * (p[0] - a[0]) + (b[1] - a[1]) * (p[1] - a[1]);
  let s = berries[0], g = nuts[0];           // start and goal of the line   //@ start
  const fx = g[0] - s[0], fy = g[1] - s[1];  // the first direction

  function tooFar() {                        // turned by more than half a circle
    return fx * (g[1] - s[1]) - fy * (g[0] - s[0]) < 0;
  }

  let moved = true;
  while (moved) {
    moved = false;                           //@ rest
    for (const q of nuts) {
      if (turn(s, g, q) <= 0) continue;
      g = q;                                 //@ nut
      moved = true;
      if (tooFar()) return false;            //@ half
    }
    for (const p of berries) {
      if (turn(s, g, p) >= 0) continue;
      s = p;                                 //@ berry
      moved = true;
      if (tooFar()) return false;            //@ half
    }
  }

  let last = 0, next = Infinity;             // along the line
  for (const p of berries) if (turn(s, g, p) === 0) last = Math.max(last, ahead(s, g, p));
  for (const q of nuts) if (turn(s, g, q) === 0) next = Math.min(next, ahead(s, g, q));
  return last < next;                        //@ order
}
` } }],
}
