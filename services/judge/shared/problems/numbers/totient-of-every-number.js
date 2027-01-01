// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['number-theory'],
  call: {
    name: 'shortest',
    takes: { n: { type: 'int', label: 'Largest bottom', min: 1, max: 50000, most: 40 } },
    gives: 'int[]',
  },
  examples: [
    { in: { n: 10 }, out: [1, 1, 2, 2, 4, 2, 6, 4, 6, 4], why: 'With the bottom 10 there are 1/10, 3/10, 7/10 and 9/10, so the last count is 4. With the bottom 7 only 7/7 can be shortened.' },
    { in: { n: 6 }, out: [1, 1, 2, 2, 4, 2], why: 'For 6 only 1/6 and 5/6 stay: 2/6 is 1/3, 3/6 is 1/2, 4/6 is 2/3 and 6/6 is 1/1.' },
    { in: { n: 1 }, out: [1], why: 'There is only the fraction 1/1.' },
  ],
  cases: [
    { name: 'Up to two', in: { n: 2 } },
    { name: 'Ends with a prime', in: { n: 13 } },
    { name: 'Ends with a power of two', in: { n: 16 } },
    { name: 'Ends with a prime squared', in: { n: 25 } },
    { name: 'Three different primes', in: { n: 30 } },
    { name: 'Up to one hundred', in: { n: 100 } },
  ],
  large: [2000, 50000],
  random: (r, n) => ({ n: n ? r.int(Math.ceil(n * 0.9), n) : r.int(1, 40) }),
  worst: (n) => ({ n }),
  approaches: [{ code: { js: `
function shortest(n) {
  const count = Array.from({ length: n + 1 }, (_, d) => d);   //@ begin
  for (let p = 2; p <= n; p++) {
    if (count[p] !== p) continue;            //@ prime
    for (let m = p; m <= n; m += p) {
      count[m] -= count[m] / p;              //@ share
    }
  }
  return count.slice(1);                     //@ end
}
` } }],
}
