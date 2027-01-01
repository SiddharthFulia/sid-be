// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['dp-advanced', 'number-theory'],
  call: {
    name: 'displayAt',
    takes: {
      n: { type: 'long', label: 'Place in the row', min: 0, max: 1000000000000000, most: 30 },
      m: { type: 'int', label: 'Divided by', min: 1, max: 50000000, most: 1000 },
    },
    gives: 'int',
  },
  examples: [
    { in: { n: 13, m: 100 }, out: 33, why: 'The number at place 13 is 89 + 144 = 233. Divided by 100 it leaves 33.' },
    { in: { n: 10, m: 1000 }, out: 55, why: '55 is smaller than 1,000, so it is shown as it is.' },
    { in: { n: 6, m: 4 }, out: 0, why: '8 stands at place 6, and 8 can be divided by 4 without a rest.' },
    { in: { n: 0, m: 7 }, out: 0, why: 'The row begins with 0 at place 0.' },
  ],
  cases: [
    { name: 'Place 1', in: { n: 1, m: 10 } },
    { name: 'Everything leaves the rest 0', in: { n: 1, m: 1 } },
    { name: 'Place 2', in: { n: 2, m: 10 } },
    { name: 'The largest m', in: { n: 40, m: 50000000 } },
    { name: 'The number has 19 digits', in: { n: 90, m: 1000 } },
    { name: 'A power of two as place', in: { n: 1024, m: 9973 } },
    { name: 'All binary digits are 1', in: { n: 65535, m: 49999991 } },
    { name: 'Odd or even', in: { n: 1000000, m: 2 } },
  ],
  large: [3000000, 1000000000000000],
  random: (r, n) => ({ n: n ? r.int(Math.ceil(n * 0.9), n) : r.int(0, 30), m: n ? r.int(40000000, 50000000) : r.int(2, r.pick([12, 100, 1000])) }),
  worst: (n) => ({ n, m: 49999991 }),
  approaches: [{ code: { js: `
function displayAt(n, m) {
  let a = 0, b = 1;                          //@ begin
  for (const digit of n.toString(2)) {
    [a, b] = [(a * (2 * b - a + m)) % m, (a * a + b * b) % m];   //@ double
    if (digit === '1') {
      [a, b] = [b, (a + b) % m];             //@ one
    }
  }
  return a;                                  //@ end
}
` } }],
}
