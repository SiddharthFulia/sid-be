// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const VALUE = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 }
const numberOf = (numeral) => [...numeral].reduce((sum, x, i) => sum + (VALUE[x] < VALUE[numeral[i + 1]] ? -VALUE[x] : VALUE[x]), 0)
const numeralOf = (number) => {
  let left = number, text = ''
  for (const [sign, value] of [['M', 1000], ['CM', 900], ['D', 500], ['CD', 400], ['C', 100], ['XC', 90], ['L', 50], ['XL', 40], ['X', 10], ['IX', 9], ['V', 5], ['IV', 4], ['I', 1]]) while (left >= value) { text += sign; left -= value }
  return text
}
export default {
  level: 'easy',
  call: {
    name: 'romanToNumber',
    takes: { numeral: { type: 'string', label: 'Numeral', least: 1, upTo: 15, most: 10, letters: 'IVXLCDM', lettersSay: 'only the signs I, V, X, L, C, D and M, as capital letters' } },
    gives: 'int',
    valid: ({ numeral }) => (numeralOf(numberOf(numeral)) === numeral && numberOf(numeral) < 4000 ? undefined : 'Numeral: this is not written by the rules. For example, 9 is IX and not VIIII or IIX.'),
  },
  examples: [
    { in: { numeral: 'MCDXIX' }, out: 1419, why: 'M is 1000, CD is 400, X is 10 and IX is 9.' },
    { in: { numeral: 'LXXXII' }, out: 82, why: 'No smaller sign stands in front of a larger one, so all are added: 50 + 30 + 2.' },
    { in: { numeral: 'XCIV' }, out: 94, why: 'Two pairs: XC is 90 and IV is 4.' },
  ],
  cases: [
    { name: 'The smallest number', in: { numeral: 'I' } },
    { name: 'A single pair', in: { numeral: 'IV' } },
    { name: 'The same sign three times', in: { numeral: 'CCC' } },
    { name: 'A pair of tens', in: { numeral: 'XL' } },
    { name: 'A pair of hundreds', in: { numeral: 'CM' } },
    { name: 'All pairs with nine', in: { numeral: 'MMMCMXCIX' } },
    { name: 'All pairs with four', in: { numeral: 'CDXLIV' } },
    { name: 'The longest numeral', in: { numeral: 'MMMDCCCLXXXVIII' } },
    { name: 'Every sign once', in: { numeral: 'MDCLXVI' } },
    { name: 'A large sign after a pair', in: { numeral: 'MCMV' } },
  ],
  random(r) {
    let numeral
    do { numeral = numeralOf(r.pick([r.int(1, 60), r.int(1, 999), r.int(1, 3999)])) } while (numeral.length > 10)
    return { numeral }
  },
  worst: (n) => ({ numeral: 'M'.repeat(n) }),
  approaches: [{ code: { js: `
const VALUE = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };

function romanToNumber(numeral) {
  let number = 0;                                 //@ begin
  for (let i = 0; i < numeral.length; i++) {
    const value = VALUE[numeral[i]];
    const next = i + 1 < numeral.length ? VALUE[numeral[i + 1]] : 0;   //@ look
    if (value < next) number -= value;            //@ minus
    else number += value;                         //@ plus
  }
  return number;                                  //@ end
}
` } }],
}
