// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const sign = (v) => String(v).replace('-', '−')
const name = ([x, y]) => `(${sign(x)}, ${sign(y)})`
function floor(a, b, spots = [a, b], { ways = false, now = [], good = [] } = {}) {
  const points = [], at = (p) => { const i = points.findIndex((o) => o[0] === p[0] && o[1] === p[1]); return i < 0 ? points.push(p) - 1 : i }
  const [s, e] = [at(a), at(b)], all = spots.map(at), lines = s === e ? [] : [[s, e, 'kept']]
  if (ways && a[0] !== b[0] && a[1] !== b[1]) { const c = at([a[0], b[1]]); lines.push([s, c, 'pair'], [c, e, 'pair']) }
  return { points, lines, tone: { now: now.map((i) => all[i]), good: good.map((i) => all[i]) } }
}
function fibonacci(n) {
  let [p, q] = [1, 1]
  while (p + q <= 2 * n) [p, q] = [p + q, p]
  const [i, j] = [Math.floor(p / 2), Math.floor(q / 2)]
  return { a: [-i, -j], b: [p - i, q - j] }
}
export default {
  level: 'easy',
  sections: ['numbers', 'number-theory'],
  call: {
    name: 'cornersUnderThread',
    takes: {
      a: { type: 'long[]', label: 'First end of the thread', min: -4000000000000000, max: 4000000000000000, least: 2, upTo: 2, most: 2 },
      b: { type: 'long[]', label: 'Second end', min: -4000000000000000, max: 4000000000000000, least: 2, upTo: 2, most: 2 },
    },
    gives: 'long',
  },
  examples: [
    { in: { a: [-3, 8], b: [12, -1] }, out: 4, why: 'From one corner under the thread to the next it is always 5 to the right and 3 down. So it touches (−3, 8), (2, 5), (7, 2) and (12, −1).' },
    { in: { a: [6, 1], b: [1, 8] }, out: 2, why: 'The thread goes 5 to the left and 7 up. Between the two ends it meets no corner exactly.' },
    { in: { a: [4, -2], b: [4, 5] }, out: 8, why: 'The thread runs along the edges of tiles, so it touches every corner from y = −2 to y = 5.' },
  ],
  hidden: [
    { name: 'Both ends at one corner', in: { a: [7, -3], b: [7, -3] }, breaks: 'Counting both ends although they are the same.', catches: ['Gives 2 for level and upright threads'] },
    { name: 'A level thread', in: { a: [9, 4], b: [-2, 4] }, breaks: 'A difference of 0. The thread touches every corner on its way, which makes 12.', catches: ['Takes the smaller difference', 'Gives 2 for level and upright threads', 'Keeps the sign of the divisor'] },
    { name: 'An upright thread', in: { a: [-5, 6], b: [-5, -9] }, breaks: 'The same for x, and a division by 0 if you work with slopes.', catches: ['Takes the smaller difference', 'Gives 2 for level and upright threads'] },
    { name: 'Exactly across the tiles', in: { a: [-4, -4], b: [5, 5] }, breaks: 'Forgetting one end. Nine tiles are crossed, and that gives ten corners.', catches: ['Forgets one end of a slanting thread'] },
    { name: 'Across to the lower left', in: { a: [3, 8], b: [-5, 2] }, breaks: 'Negative differences. Both are below 0 here, and a remainder can be negative, too.', catches: ['Keeps the sign of the divisor', 'Takes the smaller difference'] },
    { name: 'One step to the side', in: { a: [0, 0], b: [1, 100] }, breaks: 'Taking the larger difference. Between the two ends the thread meets no corner.', catches: ['Takes the larger difference', 'Forgets one end of a slanting thread'] },
    { name: 'One difference divides the other', in: { a: [-6, 1], b: [18, 9] }, breaks: 'Stopping too late. The remainder is 0 at the first division, and the answer is 9.', catches: ['Takes the larger difference', 'Forgets one end of a slanting thread'] },
    { name: 'A hundred thousand columns', in: { a: [-50000, 17], b: [50000, 70017] }, breaks: 'Decimals for the height of the thread in each column. 170 times 0.7 is a little less than 119 there.', catches: ['Takes the smaller difference', 'Takes the larger difference'] },
    { name: 'Beyond 32 bits', size: 3000000000, make: (r, n) => ({ a: [-n, 1000], b: [n, 1000 - 2 * n] }), want: ({ b }) => 2 * b[0] + 1, breaks: 'Differences of 6 billion do not fit into 32 bits.', catches: ['Keeps the differences in 32 bits', 'every-column'] },
    { name: 'The longest level thread', size: 4000000000000000, make: (r, n) => ({ a: [-n, 11], b: [n, 11] }), want: ({ b }) => 2 * b[0] + 1, breaks: 'Visiting column after column. The answer is 8,000,000,000,000,001.', catches: ['every-column', 'Keeps the differences in 32 bits'] },
    { name: 'From corner to corner of the floor', size: 4000000000000000, make: (r, n) => ({ a: [n, n], b: [-n, -n] }), want: ({ a }) => 2 * a[0] + 1, breaks: 'The same for both directions at once, with negative differences.', catches: ['every-column', 'Keeps the sign of the divisor'] },
    { name: 'Almost the same, and no corner between', size: 4000000000000000, make: (r, n) => ({ a: [-n, -n], b: [n, n - 1] }), want: () => 2, breaks: 'Rounding. The two differences are neighbours, so they have no common divisor but 1.', catches: ['every-column', 'Takes the smaller difference'] },
    { name: 'The longest calculation', size: 4000000000000000, make: (r, n) => fibonacci(n), want: () => 2, breaks: 'Nothing in the right answer, but it has most to do here. These two ways need 75 divisions.', catches: ['every-column'] },
    { name: 'Two large numbers with much in common', size: 3900000000000000, make: (r, n) => { const k = Math.floor(n / 3); return { a: [-3 * k, 2 * k], b: [3 * k, -2 * k] } }, want: ({ a }) => a[1] + 1, breaks: 'A common divisor that is itself larger than 32 bits.', catches: ['every-column', 'Keeps the differences in 32 bits', 'Forgets one end of a slanting thread'] },
  ],
  random(r) {
    const k = r.int(0, 4), [dx, dy] = r.pick([[1, 2], [3, -1], [-2, 3], [0, 1], [-1, 0], [1, 1], [-3, -2], [2, -5]]), a = [r.int(-9, 9), r.int(-9, 9)]
    return r.chance(0.7) ? { a, b: [a[0] + k * dx, a[1] + k * dy] } : { a, b: [r.int(-9, 9), r.int(-9, 9)] }
  },
  worst: (n) => ({ a: [0, 0], b: [n, n - 1] }),
  approaches: [{ code: { js: `
function cornersUnderThread(a, b) {
  let p = Math.abs(b[0] - a[0]), q = Math.abs(b[1] - a[1]);  //@ ways
  while (q) [p, q] = [q, p % q];                             //@ rest
  return p + 1;                          // p steps have p + 1 ends //@ done
}
` } }],
}
