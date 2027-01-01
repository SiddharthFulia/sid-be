// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['numbers'],
  call: {
    name: 'wholeRoot',
    takes: { n: { type: 'long', label: 'Number of tiles', min: 0, max: 100000000000000, most: 99 } },
    gives: 'int',
  },
  examples: [
    { in: { n: 32 }, out: 5, why: '5 rows of 5 need 25 tiles, and 7 are left. For 6 rows of 6 you would need 36.' },
    { in: { n: 49 }, out: 7, why: '7 times 7 is 49, so no tile is left over.' },
    { in: { n: 3 }, out: 1, why: 'Two rows of two would need 4 tiles. One of the three is laid.' },
  ],
  cases: [
    { name: 'No tiles', in: { n: 0 } },
    { name: 'One tile', in: { n: 1 } },
    { name: 'One less than a square', in: { n: 24 } },
    { name: 'One more than a square', in: { n: 82 } },
    { name: 'A square of four', in: { n: 4 } },
    { name: 'The largest square in 32 bits', in: { n: 2147395600 } },
    { name: 'One more than 32 bits can hold', in: { n: 2147483648 } },
    { name: 'One less than the largest', in: { n: 99999999999999 } },
    { name: 'The largest n', in: { n: 100000000000000 } },
  ],
  large: [1000000, 1000000000000],
  random: (r, n) => ({ n: n ? r.int(Math.floor(n / 2), n) : r.int(0, 99) }),
  worst: (n) => ({ n }),
  approaches: [{ code: { js: `
function wholeRoot(n) {
  if (n === 0) return 0;                    //@ empty
  let side = n;                             //@ begin
  while (side > Math.floor(n / side)) {
    side = Math.floor((side + Math.floor(n / side)) / 2);   //@ mean
  }
  return side;                              //@ done
}
` } }],
}
