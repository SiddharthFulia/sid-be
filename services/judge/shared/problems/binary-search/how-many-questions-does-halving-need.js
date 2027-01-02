// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['numbers', 'bits'],
  call: {
    name: 'questionsNeeded',
    takes: { n: { type: 'long', label: 'Largest number', min: 1, max: 9000000000000000, most: 16 } },
    gives: 'int',
  },
  examples: [
    { in: { n: 8 }, out: 4, why: 'Name 4, then 6, then 7. If she still says “larger”, it is the 8, and naming it is the fourth question. No plan manages with three.' },
    { in: { n: 7 }, out: 3, why: 'Name 4 first. Three numbers are left on either side, and two questions are enough for them.' },
    { in: { n: 1 }, out: 1, why: 'There is only one number, but it has to be named.' },
  ],
  hidden: [
    { name: 'Two numbers', in: { n: 2 }, breaks: 'Taking the logarithm of 2. It is 1, but when the first guess is wrong, a second one is needed.', catches: ['Rounds the logarithm up'] },
    { name: 'Five numbers', in: { n: 5 }, breaks: 'Rounding the logarithm up and adding one for safety. Name 3, and two questions are enough for either side.', catches: ['Rounds up and adds one', 'Names one number after the other'] },
    { name: 'One less than a power of two', in: { n: 1023 }, breaks: 'Adding a question that nobody needs. Every question leaves two sides of equal size here, and ten are enough.', catches: ['Rounds up and adds one'] },
    { name: 'A power of two', in: { n: 1024 }, breaks: 'Believing that 2 to the power of 10 takes 10 questions. One number is left over every time, and that makes 11.', catches: ['Rounds the logarithm up'] },
    { name: 'A thousand numbers', in: { n: 1000 }, breaks: 'Rounding the larger side up. If you name the middle one of 125 numbers, 62 are left on it and not 63.', catches: ['Rounds up and adds one'] },
    { name: 'One more than 31 bits can hold', in: { n: 2147483648 }, breaks: 'Halving with a shift in 32 bits. The number becomes negative there, and the loop does not even begin.', catches: ['Halves in 32 bits', 'Rounds the logarithm up'] },
    { name: 'Three billion and more', in: { n: 3333333333 }, breaks: 'Halving with a shift in 32 bits, where more than two billion do not fit.', catches: ['Halves in 32 bits', 'Rounds up and adds one'] },
    { name: 'A large number, one short of a border', in: { n: 562949953421311 }, breaks: 'Trusting a logarithm. This is 2 to the power of 49, minus one, and with decimals the result comes out as 49 exactly.', catches: ['Trusts the decimals of the logarithm', 'Halves in 32 bits'] },
    { name: 'A larger one, one short of a border', in: { n: 4503599627370495 }, breaks: 'Trusting a logarithm again. The difference to the next power of two is too small for a number with decimals.', catches: ['Trusts the decimals of the logarithm', 'Halves in 32 bits'] },
    { name: 'And once more, one short', in: { n: 1125899906842623 }, breaks: 'Rounding in the last digit of a logarithm. Fifty questions are enough, and it says 51.', catches: ['Trusts the decimals of the logarithm', 'Halves in 32 bits'] },
    { name: 'The largest power of two', in: { n: 4503599627370496 }, breaks: 'Stopping when one number is left. It has to be named too, and that is question 53.', catches: ['Rounds the logarithm up'] },
    { name: 'The largest number of all', in: { n: 9000000000000000 }, breaks: 'Naming one number after the other. That would take nine quadrillion questions and not 53.', catches: ['Names one number after the other', 'Halves in 32 bits'] },
  ],
  random: (r, n = r.int(1, 16)) => ({ n }),
  worst: (n) => ({ n }),
  approaches: [{ code: { js: `
function questionsNeeded(n) {
  return n.toString(2).length;                //@ count
}
` } }],
}
