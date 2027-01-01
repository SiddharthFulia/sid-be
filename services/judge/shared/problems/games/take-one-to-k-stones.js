// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'firstWins',
    takes: {
      n: { type: 'int', label: 'Shells', min: 1, max: 1000000, most: 8 },
      k: { type: 'int', label: 'At most in one move', min: 1, max: 1000, most: 4 },
    },
    gives: 'bool',
  },
  examples: [
    { in: { n: 5, k: 2 }, out: true, why: 'The first takes 2 and leaves 3. If the second takes 1, the first takes 2. If the second takes 2, the first takes 1. Either way the last shell goes to the first.' },
    { in: { n: 8, k: 3 }, out: false, why: 'Whatever the first takes, the second can take so many that 4 are left, and after that the same once more.' },
    { in: { n: 6, k: 3 }, out: true, why: 'The first takes 2. Then the second faces 4 shells and cannot take them all.' },
  ],
  cases: [
    { name: 'A single shell', in: { n: 1, k: 1 } },
    { name: 'Only one at a time, even', in: { n: 6, k: 1 } },
    { name: 'Only one at a time, odd', in: { n: 7, k: 1 } },
    { name: 'All in one move', in: { n: 12, k: 12 } },
    { name: 'One more than allowed', in: { n: 13, k: 12 } },
    { name: 'Two rounds and one shell', in: { n: 11, k: 4 } },
    { name: 'Three full rounds', in: { n: 18, k: 5 } },
    { name: 'k much larger than n', in: { n: 3, k: 1000 } },
  ],
  large: [1000000],
  random: (r, n) => (n ? { n: r.int(Math.ceil(n * 0.9), n), k: r.int(2, 9) } : { n: r.int(1, 8), k: r.int(1, 4) }),
  worst: (n) => ({ n: n - (n % 4), k: 3 }),
  approaches: [{ code: { js: `
function firstWins(n, k) {
  const group = k + 1;
  const rest = n % group;                              //@ rest
  return rest !== 0;                                   //@ end
}
` } }],
}
