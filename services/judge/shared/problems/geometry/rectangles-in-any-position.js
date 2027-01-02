// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = ([x, y]) => `(${x}, ${y})`.replaceAll('-', '−')
const some = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`
function places(r, n, one) {
  const seen = new Set(), list = []
  while (list.length < n) { const p = one(), key = p.join(); if (!seen.has(key)) { seen.add(key); list.push(p) } }
  return list
}
const ring = (square) => range(0, Math.floor(Math.sqrt(square)) + 1).flatMap((x) => { const y = Math.round(Math.sqrt(square - x * x)); return x * x + y * y !== square ? [] : [[x, y], [-x, y], [x, -y], [-x, -y]].filter((p, i, all) => all.findIndex((q) => q[0] === p[0] && q[1] === p[1]) === i) })
export default {
  level: 'hard',
  sections: ['hashing'],
  call: {
    name: 'smallestCover',
    takes: { holes: { type: 'int[][]', label: 'Places of the holes', min: -2500, max: 2500, least: 1, upTo: 1000, wide: 2, most: 8 } },
    gives: 'int',
    valid({ holes }) {
      if (holes.some((p) => p.length !== 2)) return 'Every hole needs exactly two numbers, x and y.'
      if (new Set(holes.map(String)).size < holes.length) return 'No two holes may be at the same place.'
    },
  },
  examples: [
    { in: { holes: [[7, 6], [2, 2], [1, 0], [2, 6], [7, 2], [3, 0], [6, 4]] }, out: 10, why: 'Two covers fit: an upright one with 5 · 4 = 20, and a slanted one on (3, 0), (7, 2), (6, 4) and (2, 2) with 10.' },
    { in: { holes: [[0, 0], [4, 1], [6, 4], [2, 3], [8, 0]] }, out: 0, why: 'The first four form a slanted shape with equal opposite sides, but without a right angle.' },
    { in: { holes: [[2, 0], [4, 3], [1, 5], [-1, 2]] }, out: 13, why: 'A square that stands on a corner. Its side is a root, its area is 2² + 3² = 13.' },
  ],
  hidden: [
    { name: 'A single hole', in: { holes: [[4, -1]] }, breaks: 'Starting with a huge number and returning it. With a single hole no cover fits, and the answer is 0.' },
    { name: 'Equal diagonals, other middles', in: { holes: [[0, 0], [8, 0], [6, 3], [2, 3]] }, breaks: 'Comparing the lengths of the diagonals only. They are equal here, but they cross beside their middles.', catches: ['Takes equal diagonals without their middles'] },
    { name: 'Half a step aside', in: { holes: [[4, 4], [0, 1], [4, 0], [1, 4]] }, breaks: 'Cutting the middle down to whole places. The two middles are (2, 2.5) and (2.5, 2), and both would become (2, 2).', catches: ['Cuts the middle down to whole places'] },
    { name: 'Upright and alone', in: { holes: [[-3, -2], [4, 5], [4, -2], [-3, 5], [0, 1]] }, breaks: 'Code for slanted covers only, which divides by a slope. Here everything is upright: 7 · 7 = 49.' },
    { name: 'The smaller one comes last', in: { holes: [[0, 0], [9, 0], [9, 6], [0, 6], [3, 1], [5, 2], [4, 4], [2, 3]] }, breaks: 'Stopping at the first cover that fits. It has 54, a slanted one further on has only 5.', catches: ['Returns the first cover it finds', 'Looks at upright covers only'] },
    { name: 'Two covers with one middle', in: { holes: [[2, 0], [4, 6], [0, 2], [6, 4], [0, 4], [6, 2]] }, breaks: 'Keeping only one diagonal for each middle and length. Three diagonals share both here, and the last two make the smallest cover.', catches: ['Keeps one diagonal for each group'] },
    { name: 'Eight holes on one circle', in: { holes: [[10, 5], [0, 5], [8, 9], [2, 1], [9, 8], [1, 2], [5, 10], [5, 0]] }, breaks: 'Only the first diagonal of a group as a partner. It gives 30 at best, while the second and the third one give 14.', catches: ['Keeps one diagonal for each group', 'Returns the first cover it finds'] },
    { name: 'An area a hair below', in: { holes: [[0, 0], [2, 3], [-3, 2], [-1, 5], [10, 10]] }, breaks: 'Multiplying two roots. The sides are √13 each, and their product comes out as 12.999999999999998.', catches: ['Cuts off the decimals of the area'] },
    { name: 'The corners of the largest plate', in: { holes: [[2500, 2500], [-2500, 2500], [-2500, -2500], [2500, -2500], [4, 4], [0, 1], [4, 0], [1, 4]] }, breaks: 'Keys that are too tight, and shapes that are almost a cover. The square of the long diagonal is 50 million, the area 25 million.', catches: ['Takes equal diagonals without their middles', 'Cuts the middle down to whole places'] },
    { name: 'Thirty-two holes in a ring', size: 32, make: (r, n) => ({ holes: r.shuffle(ring(1105)).slice(0, n) }), breaks: 'Comparing each diagonal with one other only. All 16 long diagonals cross in the middle and are equally long.', catches: ['Keeps one diagonal for each group', 'Returns the first cover it finds'] },
    { name: 'A hundred and fifty holes', size: 150, make: (r, n) => ({ holes: places(r, n, () => [r.int(-60, 60), r.int(-60, 60)]) }), breaks: 'Shapes that are almost rectangles. Hundreds of pairs share a middle or a length here, few share both.', catches: ['Takes every shape with one middle', 'Takes equal diagonals without their middles', 'Cuts the middle down to whole places'] },
    { name: 'Largest size, a slanted grid', size: 1000, make: (r, n) => ({ holes: r.shuffle(range(0, n).map((k) => { const i = k % 50, j = Math.floor(k / 50); return [i * 74 - j * 3 - 1800, i * 3 + j * 74 - 1100] })) }), want: () => 5485, breaks: 'Trying three holes at a time, half a billion cases. Thousands of covers fit, and no side of the smallest one is upright.', catches: ['corner-and-look-up: python', 'Looks at upright covers only', 'Returns the first cover it finds'], near: ['corner-and-look-up: js, java, cpp'] },
    { name: 'Largest size, rings around one middle', size: 1000, make: (r, n) => ({ holes: r.shuffle([5928325, 5663125, 5110625, 4005625, 6105125, 5889650, 5729425].flatMap(ring).slice(0, n)) }), breaks: 'Keeping too little of a group. Hundreds of diagonals cross in (0, 0), and up to 96 of them are equally long.', catches: ['corner-and-look-up: python', 'Returns the first cover it finds'], near: ['corner-and-look-up: js, java, cpp'] },
    { name: 'Largest size, all on one line', size: 1000, make: (r, n) => ({ holes: r.shuffle(range(0, n).map((i) => [3 * i - 2248, 2 * i - 1499])) }), want: () => 0, breaks: 'Shapes without any area. Many pairs have the same middle or the same length, but no cover fits.', catches: ['corner-and-look-up: python'], near: ['corner-and-look-up: js, java, cpp'] },
    { name: 'Largest size, by chance', size: 1000, make: 'random', breaks: 'Anything beyond the pairs. Most of the half a million pairs are alone in their group.', catches: ['corner-and-look-up: python'], near: ['corner-and-look-up: js, java, cpp'] },
  ],
  random(r, n) {
    if (n) return { holes: places(r, n, () => [r.int(-2500, 2500), r.int(-2500, 2500)]) }
    // One or two rectangles are put in most of the time
    const list = [], add = (p) => { if (list.length < 8 && p.every((v) => v >= 0 && v <= 11) && !list.some((q) => q[0] === p[0] && q[1] === p[1])) list.push(p) }
    // Sometimes three or four diagonals with the same length cross in one place
    const [u, v] = [5, r.int(5, 6)], star = r.chance(0.35) ? r.shuffle([[5, 0], [0, 5], [3, 4], [4, 3], [3, -4], [4, -3]]).slice(0, r.int(3, 4)) : []
    star.forEach(([a, b]) => { add([u + a, v + b]); add([u - a, v - b]) })
    for (const _ of range(0, star.length ? 0 : r.int(0, 2))) {
      const [x, y, a, b, k] = [r.int(0, 6), r.int(0, 6), r.int(1, 4), r.int(0, 2), r.int(1, 2)], all = [[x, y], [x + a, y + b], [x - k * b, y + k * a], [x + a - k * b, y + b + k * a]]
      if (all.every((p) => p.every((v) => v >= 0 && v <= 9))) all.forEach(add)
    }
    const more = Math.min(8, list.length + r.int(1, 4))
    while (list.length < more) add([r.int(0, 8), r.int(0, 8)])
    return { holes: r.shuffle(list) }
  },
  worst: (n) => ({ holes: range(0, n).map((k) => { const w = Math.ceil(Math.sqrt(n)), i = k % w, j = Math.floor(k / w); return [i * 20 - j * 10, i * 10 + j * 20] }) }),
  approaches: [{ code: { js: `
function smallestCover(holes) {
  const n = holes.length, last = new Map(), before = new Map();  //@ begin
  let best = 0;                                              //@ begin
  for (let i = 0; i < n; i++) {
    const [x, y] = holes[i];
    for (let j = 0; j < i; j++) {
      const u = holes[j][0], v = holes[j][1], dx = x - u, dy = y - v;
      const key = ((x + u) * 10001 + y + v) * 50000001 + dx * dx + dy * dy;  //@ key
      let d = last.get(key);             // the number of a diagonal from a to b is a · n + b
      if (d !== undefined) before.set(i * n + j, d);
      last.set(key, i * n + j);                              //@ note
      while (d !== undefined) {
        const a = holes[Math.floor(d / n)], b = holes[d % n];
        const area = Math.abs(dx * (a[1] - b[1]) - dy * (a[0] - b[0])) / 2;  //@ area
        if (best === 0 || area < best) {
          best = area;                                       //@ best
        }
        d = before.get(d);
      }
    }
  }
  return best;                                               //@ end
}
` } }],
}
