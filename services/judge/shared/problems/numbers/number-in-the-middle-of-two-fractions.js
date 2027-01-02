// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const HUGE = 4000000000000000
const darker = (a, b, c, d) => BigInt(a) * BigInt(d) > BigInt(c) * BigInt(b)
export default {
  level: 'very hard',
  sections: ['number-theory', 'binary-search'],
  call: {
    name: 'greyBetween',
    takes: {
      a: { type: 'long', label: 'Light: black', min: 0, max: HUGE, most: 20 },
      b: { type: 'long', label: 'Light: white', min: 1, max: HUGE, most: 20 },
      c: { type: 'long', label: 'Dark: black', min: 1, max: HUGE, most: 20 },
      d: { type: 'long', label: 'Dark: white', min: 1, max: HUGE, most: 20 },
    },
    gives: 'long[]',
    valid: ({ a, b, c, d }) => (darker(c, d, a, b) ? undefined : 'The first grey has to be lighter than the second.'),
  },
  examples: [
    { in: { a: 17, b: 10, c: 2, d: 1 }, out: [7, 4], why: '7 / 4 is 1.75 and lies between 1.7 and 2. With 1, 2 or 3 parts of white nothing fits: 3 / 2 and 5 / 3 are too light, and 2 / 1 is the dark patch itself.' },
    { in: { a: 4, b: 9, c: 7, d: 12 }, out: [1, 2], why: 'One part of black on two parts of white: 0.5 lies between 0.444 and 0.583.' },
    { in: { a: 5, b: 4, c: 9, d: 2 }, out: [2, 1], why: '2, 3 and 4 parts of black on one part of white lie between 1.25 and 4.5. The fewest parts of black are 2.' },
  ],
  hidden: [
    { name: 'Between two whole numbers', in: { a: 2, b: 1, c: 3, d: 1 }, breaks: 'Taking one of the ends. 2 and 3 are the patches themselves, and the half between them is the answer.', catches: ['Lets an end count'] },
    { name: 'The dark patch is a whole number', in: { a: 5, b: 2, c: 3, d: 1 }, breaks: 'Returning 3 / 1. It needs the fewest parts of white, but it is not below the dark patch.', catches: ['Lets an end count'] },
    { name: 'No black at all', in: { a: 0, b: 7, c: 1, d: 5 }, breaks: 'Turning 0 / 7 upside down and dividing by 0. Everything above 0 is allowed here, and 1 / 6 is the first below 1 / 5.' },
    { name: 'Fractions that can be shortened', in: { a: 6, b: 4, c: 14, d: 8 }, breaks: 'Adding tops and bottoms as they are. That gives 20 / 12, and 5 / 3 is the same grey with less paint.', catches: ['Adds tops and bottoms'] },
    { name: 'Shortening is not enough', in: { a: 3, b: 10, c: 5, d: 8 }, breaks: 'Adding tops and bottoms and shortening the result. 8 / 18 becomes 4 / 9, but 1 / 2 lies between the two as well.', catches: ['Adds and shortens'] },
    { name: 'More white than in both patches', in: { a: 3, b: 7, c: 4, d: 9 }, breaks: 'Trying only up to the larger number of white parts. Here nothing fits with less than 16.', catches: ['Stops at the larger number of white parts'] },
    { name: 'Several whole numbers', in: { a: 1, b: 3, c: 9, d: 2 }, breaks: 'Coming from the dark side. 1, 2, 3 and 4 need one part of white each, and 1 needs the least black.', catches: ['Takes the largest whole number'] },
    { name: 'Large numbers, a wide gap', size: HUGE, make: (r, n) => { const b = r.int(Math.ceil(n / 2), n), d = r.int(Math.ceil(n / 2), n); return { a: Math.floor(b / 7 * 3), b, c: Math.ceil(d / 5 * 3), d } }, want: () => [1, 2], breaks: 'Comparing by products in 64 bits. a · d has 31 digits, and what is left of it is a number by chance.', catches: ['Adds tops and bottoms', 'Takes the exact middle'] },
    { name: 'A drop of black', size: HUGE, make: (r, n) => ({ a: 0, b: 1, c: 1, d: n }), want: ({ d }) => [1, d + 1], breaks: 'Going up one part of white at a time, or one branch of the tree at a time. Both need four quadrillion steps.', catches: ['every-number-of-parts', 'branch-by-branch'] },
    { name: 'Almost only black', size: HUGE, make: (r, n) => ({ a: n - 1, b: 1, c: n, d: 1 }), want: ({ c }) => [2 * c - 1, 2], breaks: 'Coming from above in steps of one part of black. Two parts of white are enough, but the tree is four quadrillion branches high.', catches: ['branch-by-branch', 'Lets an end count'] },
    { name: 'Two greys nobody can tell apart', size: HUGE, make: (r, n) => ({ a: n, b: n - 1, c: n - 1, d: n - 2 }), want: ({ a, b }) => [2 * a - 1, 2 * b - 1], breaks: 'Working with decimals. Both are 1.00000000000000025, and a decimal number has no room for the digit in which they differ.', catches: ['every-number-of-parts', 'branch-by-branch', 'Works with decimals'] },
    { name: 'As slow as it gets', size: HUGE, make: (r, n) => { let [x, y, z] = [1, 1, 2]; while (y + z <= n) [x, y, z] = [y, z, y + z]; return darker(y, x, z, y) ? { a: z, b: y, c: y, d: x } : { a: y, b: x, c: z, d: y } }, want: ({ a, b, c, d }) => [a + c, b + d], breaks: 'Too few steps back up. The whole part is 1 each time, and the numbers shrink as slowly as they can.', catches: ['every-number-of-parts', 'Works with decimals'] },
    { name: 'Large numbers, by chance', size: HUGE, make: 'random', breaks: 'Trying all numbers of white parts, and every calculation that is rounded somewhere.', catches: ['every-number-of-parts', 'Works with decimals'] },
  ],
  random: (r, size) => {
    if (!size) {
      const [a, b, c, d] = [r.int(0, 15), r.int(1, 15), r.int(0, 15), r.int(1, 15)]
      return a * d < c * b ? { a, b, c, d } : a * d > c * b ? { a: c, b: d, c: a, d: b } : { a, b, c: c + 1, d }
    }
    // Down the tree of all fractions. Whatever lies between the two walls stays the answer when they move closer to it
    let low = [0, 1], high = [1, 0], mid = [1, 1], left = r.chance(0.5)
    for (;;) {
      const t = r.int(1, 6), [l, h] = left ? [low, [high[0] + t * low[0], high[1] + t * low[1]]] : [[low[0] + t * high[0], low[1] + t * high[1]], high]
      if (Math.max(l[0] + h[0], l[1] + h[1]) > size / 6) break
      low = l; high = h; mid = [l[0] + h[0], l[1] + h[1]]; left = !left
    }
    const s = r.int(1, 4), t = r.int(1, 4)
    return { a: low[0] + s * mid[0], b: low[1] + s * mid[1], c: high[0] + t * mid[0], d: high[1] + t * mid[1] }
  },
  worst: (n) => ({ a: 0, b: 1, c: 1, d: n }),
  approaches: [{ code: { js: `
function greyBetween(a, b, c, d) {
  const k = Math.floor(a / b);           //@ whole
  if (d === 0 || Math.floor((c - 1) / d) > k) {
    return [k + 1, 1];                   //@ inside
  }
  const [u, v] = greyBetween(d, c - k * d, b, a - k * b);   //@ turn
  return [k * u + v, u];                 //@ back
}
` } }],
}
