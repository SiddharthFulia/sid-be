// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const common = (a, b) => (b ? common(b, a % b) : a)
export default {
  level: 'medium',
  sections: ['numbers'],
  call: {
    name: 'lastGap',
    takes: {
      a: { type: 'int', label: 'First coin', min: 1, max: 10000000, most: 11 },
      b: { type: 'int', label: 'Second coin', min: 1, max: 10000000, most: 11 },
    },
    gives: 'long',
    valid: ({ a, b }) => { const g = common(a, b); return g > 1 ? `Both coins can be divided by ${g}, so there is no last price that cannot be paid.` : undefined },
  },
  examples: [
    { in: { a: 5, b: 8 }, out: 27, why: '28 is 8 + 5 + 5 + 5 + 5, 29 is 8 + 8 + 8 + 5, and so it goes on without a gap. For 27 there is no way.' },
    { in: { a: 7, b: 3 }, out: 11, why: '12 is four times 3, 13 is 7 + 3 + 3, 14 is 7 + 7. Everything after that is one of these three and some coins of 3.' },
    { in: { a: 4, b: 9 }, out: 23, why: '23 is 9 + 14 or 9 + 9 + 5. Neither 14 nor 5 can be paid with coins of 4, and 23 itself cannot either.' },
    { in: { a: 1, b: 6 }, out: -1, why: 'With coins of 1 every price can be paid.' },
  ],
  cases: [
    { name: 'Two coins worth 1', in: { a: 1, b: 1 } },
    { name: 'The second coin is worth 1', in: { a: 7, b: 1 } },
    { name: 'A single price is out of reach', in: { a: 2, b: 3 } },
    { name: 'Neighbouring numbers', in: { a: 10, b: 9 } },
    { name: 'A coin of 2 and an odd one', in: { a: 2, b: 11 } },
    { name: 'The larger coin comes first', in: { a: 11, b: 4 } },
    { name: 'A small coin and a very large one', in: { a: 3, b: 10000 } },
    { name: 'Two primes with three digits', in: { a: 397, b: 401 } },
  ],
  large: [100, 3000, 10000000],
  random(r, n) {
    const top = n ?? 11
    for (;;) { const a = r.int(n ? n >> 1 : 1, top), b = r.int(n ? n >> 1 : 1, top); if (common(a, b) === 1) return { a, b } }
  },
  worst: (n) => ({ a: n, b: n - 1 || 1 }),
  approaches: [{ code: { js: `
function lastGap(a, b) {
  return a * b - a - b;                //@ end
}
` } }],
}
