// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['numbers'],
  call: {
    name: 'restOfCalculation',
    takes: {
      start: { type: 'int', label: 'First number', min: 0, max: 1000000000, most: 99 },
      signs: { type: 'string', label: 'Signs of the steps', letters: '+*-', lettersSay: 'only the signs +, - and *', least: 0, upTo: 100000, most: 6 },
      numbers: { type: 'int[]', label: 'Numbers of the steps', min: 0, max: 1000000000, least: 0, upTo: 100000, most: 6 },
      m: { type: 'int', label: 'Divide by m', min: 1, max: 90000000, most: 10 },
    },
    gives: 'int',
    valid: ({ signs, numbers }) => (signs.length !== numbers.length ? `There are ${signs.length} signs and ${numbers.length} numbers. Each step needs one of both.` : undefined),
  },
  examples: [
    { in: { start: 4, signs: '-*+*', numbers: [6, 3, 2, 9], m: 7 }, out: 6, why: '4 - 6 is -2, times 3 is -6, plus 2 is -4, times 9 is -36. From -42, a multiple of 7, it is 6 up to -36.' },
    { in: { start: 2, signs: '+*', numbers: [5, 4], m: 9 }, out: 1, why: '2 + 5 is 7, and all of it is multiplied by 4. 28 is three times 9 and 1 more.' },
    { in: { start: 12, signs: '****', numbers: [9999, 9999, 9999, 9999], m: 10 }, out: 2, why: 'The result has 18 digits. The rest after dividing by 10 is its last digit, a 2.' },
    { in: { start: 8, signs: '', numbers: [], m: 5 }, out: 3, why: 'Without any step the result is 8 itself.' },
  ],
  cases: [
    { name: 'Every rest by 1 is 0', in: { start: 5, signs: '+*', numbers: [3, 7], m: 1 } },
    { name: 'Times 0 in the middle', in: { start: 9, signs: '+*+', numbers: [8, 0, 4], m: 6 } },
    { name: 'Below 0, and exactly a multiple', in: { start: 1, signs: '-', numbers: [13], m: 4 } },
    { name: 'Only taking away', in: { start: 0, signs: '---', numbers: [5, 8, 11], m: 9 } },
    { name: 'Below 0, then multiplied', in: { start: 2, signs: '-*', numbers: [7, 4], m: 6 } },
    { name: 'The largest numbers', in: { start: 1000000000, signs: '**-', numbers: [1000000000, 999999999, 1000000000], m: 90000000 } },
    { name: 'The largest product of two rests', in: { start: 89999999, signs: '*', numbers: [89999998], m: 90000000 } },
    { name: 'Take away a number far above m', in: { start: 3, signs: '-+*', numbers: [1000000000, 17, 999999937], m: 89999999 } },
  ],
  large: [1000, 100000],
  random(r, n) {
    const length = n || r.int(0, 6), numbers = n ? r.ints(length, 1, 1000000000) : r.ints(length, 0, 12)
    return { start: n ? r.int(0, 1000000000) : r.int(0, 20), signs: r.word(length, '+-*'), numbers, m: n ? r.int(80000000, 90000000) : r.int(2, 10) }
  },
  worst: (n) => ({ start: 1000000000, signs: '*-*+'.repeat(Math.ceil(n / 4)).slice(0, n), numbers: range(0, n).map((i) => 999999999 - (i % 1000)), m: 89999999 }),
  approaches: [{ code: { js: `
function restOfCalculation(start, signs, numbers, m) {
  let rest = start % m;                //@ start
  for (let i = 0; i < numbers.length; i++) {
    const x = numbers[i] % m;
    if (signs[i] === '+') rest = (rest + x) % m;   //@ plus
    else if (signs[i] === '-') rest = (rest - x + m) % m;   //@ minus
    else rest = rest * x % m;          //@ times
  }
  return rest;                         //@ end
}
` } }],
}
