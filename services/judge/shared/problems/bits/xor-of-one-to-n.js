// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'checkNumber',
    takes: { n: { type: 'long', label: 'Last number n', min: 1, max: 1000000000000000, most: 15 } },
    gives: 'long',
  },
  examples: [
    { in: { n: 6 }, out: 7, why: 'One after the other gives 1, 3, 0, 4, 1 and at last 7. The result can be larger than n.' },
    { in: { n: 9 }, out: 1, why: 'After 7 numbers everything has cancelled to 0. Then `0 ^ 8 ^ 9` is 1.' },
    { in: { n: 4 }, out: 4, why: '`1 ^ 2 ^ 3` is 0, so only the 4 remains.' },
    { in: { n: 1 }, out: 1, why: 'There is only one number and nothing to combine it with.' },
  ],
  cases: [
    { name: 'Two numbers', in: { n: 2 } },
    { name: 'The first group of four is full', in: { n: 3 } },
    { name: 'All switches on', in: { n: 255 } },
    { name: 'One after a power of two', in: { n: 257 } },
    { name: 'Two over', in: { n: 1022 } },
    { name: 'A multiple of four', in: { n: 100 } },
    { name: 'A million and one', in: { n: 1000001 } },
  ],
  large: [1000, 1000000000000, 1000000000000000],
  random: (r, n) => ({ n: n ? r.int(Math.ceil(n / 2), n) : r.int(1, 15) }),
  worst: (n) => ({ n }),
  approaches: [{ code: { js: `
function checkNumber(n) {
  const rest = n % 4;                //@ rest
  if (rest === 0) return n;          //@ zero
  if (rest === 1) return 1;          //@ one
  if (rest === 2) return n + 1;      //@ two
  return 0;                          //@ full
}
` } }],
}
