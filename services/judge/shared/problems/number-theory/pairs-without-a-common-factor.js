// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['numbers'],
  call: {
    name: 'goodPairs',
    takes: { teeth: { type: 'int[]', label: 'Teeth of each gear', min: 1, max: 100000, least: 1, upTo: 100000, most: 7 } },
    gives: 'long',
  },
  examples: [
    { in: { teeth: [4, 6, 9, 5, 6, 8] }, out: 7, why: 'The 5 fits all five others. 9 and 4 fit as well, and so do 9 and 8. The other eight pairs share a 2 or a 3.' },
    { in: { teeth: [6, 10, 15] }, out: 0, why: 'No number above 1 divides all three. But only two gears meet at a time, and they always share a 2, a 3 or a 5.' },
    { in: { teeth: [8, 9, 8] }, out: 2, why: 'Neither 8 nor 9 is prime, and still they share nothing. The two gears with 8 teeth share the 8.' },
    { in: { teeth: [1, 1, 5] }, out: 3, why: 'A wheel with one tooth has only the factor 1. It fits everything, also another one of its kind.' },
  ],
  cases: [
    { name: 'A single gear', in: { teeth: [7] } },
    { name: 'The same prime twice', in: { teeth: [13, 13] } },
    { name: 'Only powers of two', in: { teeth: [2, 4, 8, 16, 1] } },
    { name: 'All pairs share the 6', in: { teeth: [6, 12, 18, 6] } },
    { name: 'Three primes in common', in: { teeth: [30, 60, 90, 7] } },
    { name: 'Four primes in common', in: { teeth: [210, 420, 11, 630, 13] } },
    { name: 'The numbers from 1 to 30', in: { teeth: range(1, 31) } },
    { name: 'Squares and cubes', in: { teeth: [4, 8, 9, 25, 27, 36, 49, 64, 72, 100] } },
    { name: 'The largest numbers', in: { teeth: [99999, 100000, 99991, 99998, 90090, 100000] } },
  ],
  large: [1000, 20000, 100000],
  random: (r, n) => (n ? { teeth: r.list(n, () => r.int(1, 100000)) } : { teeth: r.list(r.int(2, 7), () => r.int(1, 24)) }),
  worst: (n) => ({ teeth: range(0, n).map((i) => (i % 3 ? 100000 - (i % 50000) : 2310 * (1 + (i % 43)))) }),
  approaches: [{ code: { js: `
function goodPairs(teeth) {
  const top = teeth.reduce((a, b) => Math.max(a, b));
  const amount = new Array(top + 1).fill(0);
  for (const x of teeth) amount[x]++;

  const sign = new Array(top + 1).fill(0);   //@ start
  sign[1] = 1;
  let total = 0;
  for (let d = 1; d <= top; d++) {
    if (sign[d] === 0) continue;             //@ zero
    let gears = amount[d];
    for (let m = 2 * d; m <= top; m += d) {
      sign[m] -= sign[d];                    //@ sign
      gears += amount[m];
    }
    total += sign[d] * (gears * (gears - 1) / 2);   //@ count
  }
  return total;                              //@ end
}
` } }],
}
