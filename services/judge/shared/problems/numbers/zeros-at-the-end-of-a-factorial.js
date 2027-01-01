// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['number-theory'],
  call: {
    name: 'zerosAtEnd',
    takes: { n: { type: 'int', label: 'Last factor n', min: 0, max: 1000000000, most: 60 } },
    gives: 'int',
  },
  examples: [
    { in: { n: 27 }, out: 6, why: 'The factors 5, 10, 15 and 20 bring one zero each, and 25 = 5 · 5 brings two.' },
    { in: { n: 10 }, out: 2, why: '3,628,800 ends with two zeros. One comes from 2 · 5 and one from the 10.' },
    { in: { n: 7 }, out: 1, why: 'The product is 5,040. The zero in the middle does not count, only the one at the end.' },
    { in: { n: 4 }, out: 0, why: '1 · 2 · 3 · 4 is 24. There is no zero yet.' },
  ],
  cases: [
    { name: 'No factor at all', in: { n: 0 } },
    { name: 'The first zero', in: { n: 5 } },
    { name: 'Just before two fives at once', in: { n: 24 } },
    { name: 'Two fives at once', in: { n: 25 } },
    { name: 'Two fives a second time', in: { n: 50 } },
    { name: 'Three fives at once', in: { n: 125 } },
    { name: 'Just before four fives', in: { n: 624 } },
    { name: 'A round number', in: { n: 1000 } },
  ],
  large: [3000, 10000000, 1000000000],
  random: (r, n) => ({ n: n ? r.int(Math.ceil(n * 0.9), n) : r.int(0, 60) }),
  worst: (n) => ({ n }),
  approaches: [{ code: { js: `
function zerosAtEnd(n) {
  let zeros = 0;                             //@ begin
  while (n >= 5) {
    n = Math.floor(n / 5);                   //@ divide
    zeros += n;                              //@ divide
  }
  return zeros;                              //@ end
}
` } }],
}
