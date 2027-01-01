// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['number-theory'],
  call: {
    name: 'restOfPower',
    takes: {
      a: { type: 'int', label: 'Factor a', min: 0, max: 1000000000, most: 99 },
      n: { type: 'long', label: 'How many times, n', min: 0, max: 1000000000000000, most: 80 },
      m: { type: 'int', label: 'Divide by m', min: 1, max: 90000000, most: 999 },
    },
    gives: 'int',
  },
  examples: [
    { in: { a: 3, n: 13, m: 100 }, out: 23, why: '3 to the power of 13 is 1,594,323. Divided by 100 it leaves 23.' },
    { in: { a: 7, n: 25, m: 10 }, out: 7, why: 'The last digit goes round: 7, 9, 3, 1, and again from the start. After 24 factors it is 1, after 25 it is 7.' },
    { in: { a: 12, n: 4, m: 5 }, out: 1, why: '12 to the power of 4 is 20,736. The rest after dividing by 5 is 1.' },
    { in: { a: 5, n: 0, m: 1 }, out: 0, why: '5 to the power of 0 is 1, but every number divided by 1 leaves the rest 0.' },
  ],
  cases: [
    { name: 'No factor at all', in: { a: 8, n: 0, m: 7 } },
    { name: 'One factor, the largest', in: { a: 1000000000, n: 1, m: 9 } },
    { name: 'Zero to the power of zero', in: { a: 0, n: 0, m: 5 } },
    { name: 'Zero as a factor', in: { a: 0, n: 6, m: 5 } },
    { name: 'Every rest is 0', in: { a: 9, n: 20, m: 1 } },
    { name: 'm divides a', in: { a: 42, n: 3, m: 14 } },
    { name: 'Exponent 64, only one bit set', in: { a: 3, n: 64, m: 1000 } },
    { name: 'Exponent 63, all bits set', in: { a: 3, n: 63, m: 1000 } },
    { name: 'A square of 18 digits', in: { a: 999999999, n: 3, m: 90000000 } },
    { name: 'The largest product of two rests', in: { a: 89999999, n: 2, m: 90000000 } },
    { name: 'Nothing to multiply and m is 1', in: { a: 1000000000, n: 0, m: 1 } },
  ],
  large: [1000, 1000000000000, 1000000000000000],
  random: (r, n) => (n ? { a: r.int(1, 1000000000), n: r.int(Math.floor(n / 2), n), m: r.int(80000000, 90000000) } : { a: r.int(0, 20), n: r.int(0, 20), m: r.int(1, 40) }),
  worst: (n) => ({ a: 987654321, n, m: 89999999 }),
  approaches: [{ code: { js: `
function restOfPower(a, n, m) {
  let result = 1 % m, base = a % m;   //@ begin
  while (n > 0) {
    if (n % 2 === 1) {                //@ take look
      result = result * base % m;     //@ take
    }
    base = base * base % m;           //@ square
    n = Math.floor(n / 2);            //@ square
  }
  return result;                      //@ end
}
` } }],
}
