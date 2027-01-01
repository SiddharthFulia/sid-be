// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['binary-trees', 'number-theory'],
  call: {
    name: 'countShapes',
    takes: { n: { type: 'int', label: 'How many numbers, n', min: 0, max: 1000, most: 5 } },
    gives: 'int',
  },
  examples: [
    { in: { n: 4 }, out: 14, why: 'With 1 or 4 on top there are 5 shapes each, with 2 or 3 on top 2 shapes each. Together that is 14.' },
    { in: { n: 3 }, out: 5, why: 'Two shapes with 1 on top, two with 3 on top, and one with 2 on top.' },
    { in: { n: 2 }, out: 2, why: 'Either the 1 is on top and the 2 hangs on its right, or the 2 is on top and the 1 hangs on its left.' },
    { in: { n: 0 }, out: 1, why: 'There is one way to put up nothing at all.' },
  ],
  cases: [
    { name: 'A single number', in: { n: 1 } },
    { name: 'Five numbers', in: { n: 5 } },
    { name: 'Six numbers', in: { n: 6 } },
    { name: 'Nine numbers', in: { n: 9 } },
    { name: 'Eleven numbers', in: { n: 11 } },
  ],
  large: [100, 1000],
  random: (r, n = r.int(0, 5)) => ({ n: n > 5 ? r.int(n >> 1, n) : n }),
  worst: (n) => ({ n }),
  approaches: [{ code: { js: `
const MOD = 1000000007n;

function countShapes(n) {
  let top = 1n, bottom = 1n;                      //@ begin
  for (let size = 1n; size <= n; size++) {
    top = top * 2n * (2n * size - 1n) % MOD;      //@ ways
    bottom = bottom * (size + 1n) % MOD;          //@ share
  }
  return Number(top * power(bottom, MOD - 2n) % MOD);   //@ divide
}

function power(base, times) {
  let result = 1n;
  for (; times > 0n; times >>= 1n) {
    if (times & 1n) result = result * base % MOD;
    base = base * base % MOD;
  }
  return result;
}
` } }],
}
