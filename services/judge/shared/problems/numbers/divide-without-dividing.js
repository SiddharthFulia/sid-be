// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOST = 2147483647
export default {
  level: 'medium',
  call: {
    name: 'divide',
    takes: {
      a: { type: 'int', label: 'Number to divide', min: -2147483648, max: 2147483647, most: 999 },
      b: { type: 'int', label: 'Divided by', min: -2147483648, max: 2147483647, most: 999 },
    },
    gives: 'int',
    valid: ({ b }) => (b === 0 ? 'Divided by: nothing can be divided by 0.' : undefined),
  },
  examples: [
    { in: { a: 100, b: 7 }, out: 14, why: '14 pieces of 7 make 98. A 15th one would need 105, and 2 are left over.' },
    { in: { a: -17, b: 5 }, out: -3, why: '3 fives go into 17. The signs are different, so the result is negative. The rest is dropped, so it is not -4.' },
    { in: { a: 21, b: 7 }, out: 3, why: 'Nothing is left over: the third piece fits exactly.' },
    { in: { a: 3, b: 8 }, out: 0, why: 'Not even one 8 fits into 3.' },
  ],
  cases: [
    { name: 'Zero is divided', in: { a: 0, b: -9 } },
    { name: 'Both are negative', in: { a: -60, b: -8 } },
    { name: 'Only b is negative', in: { a: 50, b: -5 } },
    { name: 'Divided by one', in: { a: 45, b: 1 } },
    { name: 'One less than the double', in: { a: 27, b: 14 } },
    { name: 'The smallest divided by a large one', in: { a: -2147483648, b: 1073741824 } },
    { name: 'The largest divided by the smallest', in: { a: 2147483647, b: -2147483648 } },
    { name: 'The smallest divided by itself', in: { a: -2147483648, b: -2147483648 } },
  ],
  large: [1000000, 2147483647],
  random: (r, n) => (n ? { a: r.int(Math.ceil(n * 0.9), n) * r.pick([1, -1]), b: r.int(1, 9) * r.pick([1, -1]) } : { a: r.int(-99, 99), b: r.int(1, 12) * r.pick([1, 1, -1]) }),
  worst: (n) => (n === MOST ? { a: -MOST - 1, b: -1 } : { a: n, b: 1 }),
  approaches: [{ code: { js: `
function divide(a, b) {
  const size = Math.abs(a), piece = Math.abs(b);
  let rest = 0, total = 0;                   //@ begin
  for (let place = 31; place >= 0; place--) {
    rest = rest + rest + ((size >>> place) & 1);   //@ down
    total += total;                          //@ down
    if (rest >= piece) {
      rest -= piece;                         //@ fits
      total++;                               //@ fits
    }
  }
  if (a < 0 !== b < 0) total = 0 - total;
  return Math.min(total, 2147483647);        //@ end
}
` } }],
}
