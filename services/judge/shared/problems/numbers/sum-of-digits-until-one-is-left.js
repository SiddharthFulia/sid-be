// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['number-theory'],
  call: {
    name: 'luckyDigit',
    takes: { digits: { type: 'string', label: 'Number', letters: '0-9', lettersSay: 'only the digits 0 to 9', least: 1, upTo: 100000, most: 10 } },
    gives: 'int',
  },
  examples: [
    { in: { digits: '795086' }, out: 8, why: '7 + 9 + 5 + 0 + 8 + 6 is 35. That has two digits, so go on: 3 + 5 is 8.' },
    { in: { digits: '199' }, out: 1, why: '1 + 9 + 9 is 19, 1 + 9 is 10, and 1 + 0 is 1. Three rounds are needed here.' },
    { in: { digits: '18' }, out: 9, why: '1 + 8 is 9, and 9 is a single digit.' },
    { in: { digits: '0' }, out: 0, why: 'There is only one digit from the start, so nothing has to be added.' },
  ],
  cases: [
    { name: 'A single digit', in: { digits: '7' } },
    { name: 'Only zeros', in: { digits: '000' } },
    { name: 'Zeros in front', in: { digits: '0049' } },
    { name: 'Only nines', in: { digits: '99999' } },
    { name: 'A one and many zeros', in: { digits: '1000000000' } },
    { name: 'The smallest with four rounds', in: { digits: '19999999999999999999999' } },
    { name: 'Too long for 64 bits', in: { digits: '98765432109876543210123' } },
    { name: 'Too long, and nine divides it', in: { digits: '314159265358979323846264338' } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 10)) => ({ digits: r.word(n, r.chance(0.3) ? '0189' : '0123456789') }),
  worst: (n) => ({ digits: '9'.repeat(n - 1) + '8' }),
  approaches: [{ code: { js: `
function luckyDigit(digits) {
  let rest = 0;                              //@ begin
  for (const d of digits) {
    rest += Number(d);                       //@ add
    if (rest > 9) {
      rest -= 9;                             //@ nine
    }
  }
  return rest;                               //@ end
}
` } }],
}
