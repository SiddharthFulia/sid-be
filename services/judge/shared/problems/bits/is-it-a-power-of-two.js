// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['numbers'],
  call: {
    name: 'isPowerOfTwo',
    takes: { n: { type: 'int', label: 'Number of layers', min: -2147483648, max: 2147483647, most: 255 } },
    gives: 'bool',
  },
  examples: [
    { in: { n: 40 }, out: false, why: 'After 32 layers come 64. That 40 is even is not enough: halved three times it is 5, and 5 is odd.' },
    { in: { n: 64 }, out: true, why: 'Six folds: 2, 4, 8, 16, 32, 64.' },
    { in: { n: 1 }, out: true, why: 'The sheet before the first fold. 1 is two to the power of 0.' },
  ],
  hidden: [
    { name: 'No layer at all', in: { n: 0 }, breaks: 'Code that forgets the numbers below 1.', catches: ['Forgets the numbers below 1'] },
    { name: 'A negative number', in: { n: -8 }, breaks: 'Code that loses the sign: 8 is a power of two, -8 is none.' },
    { name: 'The smallest number', in: { n: -2147483648 }, breaks: 'Code that forgets the numbers below 1.', catches: ['Forgets the numbers below 1'] },
    { name: 'The largest power of two', in: { n: 1073741824 }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'The largest number', in: { n: 2147483647 }, breaks: 'Code that adds 1 first: that runs over the 32 bits of a whole number.' },
    { name: 'One less than a power', in: { n: 127 }, breaks: 'Code that halves, rounds down and waits for 1: from 127 you arrive at 1 as well.' },
    { name: 'One more than a power', in: { n: 129 }, breaks: 'Code that loses the last binary digit: without it, 129 looks like 128.' },
    { name: 'Even, with two ones in base two', in: { n: 12 }, breaks: 'Code that tests only whether the number is even.', catches: ['Tests only whether the number is even', 'Judges by the last digit'] },
    { name: 'A large sum of two powers', in: { n: 1610612736 }, breaks: 'Code that judges by the last digit.', catches: ['Tests only whether the number is even', 'Judges by the last digit'] },
    { name: 'Ends with a 6 like 16', in: { n: 96 }, breaks: 'Code that tests only whether the number is even, or that judges by the last digit.', catches: ['Tests only whether the number is even', 'Judges by the last digit'] },
  ],
  random: (r) => ({ n: r.chance(0.5) ? 2 ** r.int(0, 7) : r.int(-9, 255) }),
  worst: (n) => ({ n: 2 ** Math.floor(Math.log2(n)) }),
  approaches: [{ code: { js: `
function isPowerOfTwo(n) {
  if (n <= 0) return false;                          //@ small
  const less = n - 1;                                //@ less
  const both = n & less;                             //@ both
  return both === 0;                                 //@ end
}
` } }],
}
