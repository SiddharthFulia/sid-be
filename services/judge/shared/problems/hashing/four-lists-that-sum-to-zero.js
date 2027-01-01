// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const NUMBERS = { type: 'int[]', min: -10000, max: 10000, least: 1, upTo: 300, most: 4 }
export default {
  level: 'medium',
  sections: ['offline-methods'],
  call: {
    name: 'waysToOpen',
    takes: { a: { ...NUMBERS, label: 'First ring' }, b: { ...NUMBERS, label: 'Second ring' }, c: { ...NUMBERS, label: 'Third ring' }, d: { ...NUMBERS, label: 'Fourth ring' } },
    gives: 'long',
  },
  examples: [
    { in: { a: [3, -2], b: [-1, 4], c: [1, -4], d: [2, -3] }, out: 6, why: 'For example 3 − 1 + 1 − 3 = 0 and −2 − 1 + 1 + 2 = 0. Of the 16 settings 6 come to zero.' },
    { in: { a: [0, 0], b: [0], c: [0], d: [0, 0] }, out: 4, why: 'Every setting gives 0. The first and the last ring have two places each, so there are 2 · 2 settings.' },
    { in: { a: [5], b: [1, 2], c: [3], d: [4, 7] }, out: 0, why: 'All numbers are above 0, so no sum can come down to 0.' },
  ],
  cases: [
    { name: 'One number on each ring, it fits', in: { a: [7], b: [-3], c: [-9], d: [5] } },
    { name: 'One number on each ring, too much by 1', in: { a: [7], b: [-3], c: [-9], d: [6] } },
    { name: 'All zeros', in: { a: [0, 0, 0], b: [0, 0, 0], c: [0, 0, 0], d: [0, 0, 0] } },
    { name: 'One number three times on the last ring', in: { a: [1], b: [1], c: [1], d: [-3, -3, -3] } },
    { name: 'The same sum in different ways', in: { a: [1, 2], b: [2, 1], c: [-1, -2], d: [-2, -1] } },
    { name: 'Rings of different length', in: { a: [4], b: [-1, 0, 1, 2], c: [-5, -4], d: [1, 0, -1] } },
    { name: 'Equal sums on both sides do not open', in: { a: [1, 2], b: [3], c: [2], d: [2, 3] } },
    { name: 'Largest numbers', in: { a: [10000, -10000], b: [10000, -10000], c: [10000, -10000], d: [10000, -10000] } },
  ],
  large: [30, 300],
  random(r, n = r.int(1, 4)) {
    const far = n > 4 ? 10000 : r.pick([1, 3, 6]), ring = () => r.ints(n > 4 ? n : r.int(1, n), -far, far)
    return { a: ring(), b: ring(), c: ring(), d: ring() }
  },
  worst: (n) => ({ a: Array(n).fill(0), b: Array(n).fill(0), c: Array(n).fill(0), d: Array(n).fill(0) }),
  approaches: [{ code: { js: `
function waysToOpen(a, b, c, d) {
  const sums = new Map();
  for (const w of a) {
    for (const x of b) {
      sums.set(w + x, (sums.get(w + x) ?? 0) + 1);    //@ left
    }
  }
  let count = 0;
  for (const y of c) {
    for (const z of d) {
      const need = 0 - (y + z);                       //@ need
      count += sums.get(need) ?? 0;                   //@ look
    }
  }
  return count;                                       //@ end
}
` } }],
}
