// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['numbers'],
  call: {
    name: 'fewestTokens',
    takes: {
      red: { type: 'int', label: 'Value of a red token', min: 1, max: 1000, most: 12 },
      blue: { type: 'int', label: 'Value of a blue token', min: 1, max: 1000, most: 12 },
      amount: { type: 'int', label: 'Amount to pay', min: 0, max: 100000, most: 24 },
    },
    gives: 'int',
  },
  examples: [
    { in: { red: 5, blue: 6, amount: 21 }, out: 4, why: 'One blue and three red ones: 6 + 15 = 21. With three blue ones 3 points are left, and with two blue ones 9. No red tokens make that.' },
    { in: { red: 3, blue: 8, amount: 24 }, out: 3, why: 'Three blue tokens. Eight red ones pay the same amount, but those are more.' },
    { in: { red: 6, blue: 4, amount: 15 }, out: -1, why: 'Both values are even, so every sum is even too. 15 is not.' },
    { in: { red: 7, blue: 2, amount: 0 }, out: 0, why: 'There is nothing to pay, and no token does it.' },
  ],
  hidden: [
    { name: 'Nothing to pay', in: { red: 1, blue: 1, amount: 0 }, breaks: 'Taking an answer of 0 for “not found” and giving back -1. Zero tokens are the right way to pay nothing.', catches: ['Takes 0 for not found'] },
    { name: 'One token is enough', in: { red: 9, blue: 4, amount: 4 }, breaks: 'Looking only at the red tokens, or asking for at least one of each colour. One blue token pays this alone.', catches: ['Needs one of each colour'] },
    { name: 'The small ones have to help', in: { red: 7, blue: 3, amount: 20 }, breaks: 'Using only one colour. Neither 7 nor 3 divides 20, but two tokens of each pay it: 14 + 6.' },
    { name: 'One valuable token fewer', in: { red: 3, blue: 5, amount: 11 }, breaks: 'Taking as many valuable tokens as fit and giving up if the rest does not work out. 5 + 5 leaves 1, but 5 leaves 6.', catches: ['Takes as many valuable ones as fit'] },
    { name: 'Two ways that fit', in: { red: 2, blue: 6, amount: 12 }, breaks: 'Trying the number of valuable tokens from 0 upwards and keeping the first way that fits. Six small tokens fit first, but two large ones are fewer.', catches: ['Begins with the cheap ones', 'Thinks that red is worth more'] },
    { name: 'Too small for any token', in: { red: 4, blue: 3, amount: 2 }, breaks: 'Giving back the large start value of the search when nothing fits. The task asks for -1.', catches: ['Gives back the start value'] },
    { name: 'Two equal tokens', in: { red: 5, blue: 5, amount: 15 }, breaks: 'Sorting out the larger and the smaller value with two strict comparisons. If both are equal, neither is found.' },
    { name: 'Not as many of each', in: { red: 9, blue: 6, amount: 21 }, breaks: 'Dividing by the sum of both values. 21 is no multiple of 15, but 9 + 6 + 6 pays it.' },
    { name: 'Largest amount, tokens of 1', size: 100000, make: (r, n) => ({ red: 1, blue: 1, amount: n }), want: ({ amount }) => amount, breaks: 'Trying every pair of numbers. There are 5 billion pairs that stay within the amount.', catches: ['every-pair'] },
    { name: 'Largest amount, no way to pay it', size: 100000, make: (r, n) => ({ red: 20, blue: 30, amount: n - 1 }), breaks: 'Ending the search only when something fits. Every sum is a multiple of 10 here, and the amount is not.', catches: ['Gives back the start value'] },
    { name: 'Largest amount, 1 and 1,000', size: 100000, make: (r, n) => ({ red: 1, blue: 1000, amount: n }), want: ({ amount }) => Math.floor(amount / 1000) + (amount % 1000), breaks: 'Counting the valuable tokens from 0 upwards. 100,000 tokens of 1 point fit at once, but 100 of the others are enough.', catches: ['Begins with the cheap ones', 'Thinks that red is worth more'] },
    { name: 'Only the smaller ones fit', size: 98901, make: (r, n) => ({ red: 1000, blue: 999, amount: n }), breaks: 'Giving up after the first few tries. Only the very last one, without a token of 1,000, works out.', catches: ['Takes as many valuable ones as fit'] },
    { name: 'Largest amount, by chance', size: 100000, make: 'random', breaks: 'Stopping when the largest number of valuable tokens leaves a rest. Most of the time some of them have to go.', catches: ['Takes as many valuable ones as fit'] },
  ],
  random: (r, n) => (n ? { red: r.int(20, 60), blue: r.int(61, 200), amount: n } : { red: r.int(1, 9), blue: r.int(1, 9), amount: r.int(0, 24) }),
  worst: (n) => ({ red: 2, blue: 4, amount: 2 * (n >> 1) + 1 }),
  approaches: [{ code: { js: `
function fewestTokens(red, blue, amount) {
  const large = Math.max(red, blue), small = Math.min(red, blue);   //@ begin
  for (let k = Math.floor(amount / large); k >= 0; k--) {
    const rest = amount - k * large;                       //@ try
    if (rest % small === 0) {                              //@ try
      return k + rest / small;                             //@ fits
    }
  }
  return -1;                                               //@ none
}
` } }],
}
