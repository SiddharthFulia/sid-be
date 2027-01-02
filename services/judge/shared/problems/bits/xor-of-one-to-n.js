// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'checkNumber',
    takes: { n: { type: 'long', label: 'Last number n', min: 1, max: 1000000000000000, most: 15 } },
    gives: 'long',
  },
  examples: [
    { in: { n: 6 }, out: 7, why: 'One after the other gives 1, 3, 0, 4, 1 and at last 7. The result can be larger than n.' },
    { in: { n: 9 }, out: 1, why: 'After 7 numbers everything has cancelled to 0. Then `0 ^ 8 ^ 9` is 1.' },
    { in: { n: 4 }, out: 4, why: '`1 ^ 2 ^ 3` is 0, so only the 4 remains.' },
    { in: { n: 1 }, out: 1, why: 'There is only one number and nothing to combine it with.' },
  ],
  hidden: [
    { name: 'Two numbers', in: { n: 2 }, breaks: 'Code that gives n for every even n.', catches: ['Gives n for every even n', 'Lets the groups of four begin at 1'] },
    { name: 'The first group of four is full', in: { n: 3 }, breaks: 'Code that adds the numbers up.', catches: ['Adds the numbers up', 'Lets the groups of four begin at 1'] },
    { name: 'All switches on', in: { n: 255 }, breaks: 'Code that lets the groups of four begin at 1.', catches: ['Adds the numbers up', 'Lets the groups of four begin at 1'] },
    { name: 'One after a power of two', in: { n: 257 }, breaks: 'Code that adds the numbers up, or that lets the groups of four begin at 1.', catches: ['Adds the numbers up', 'Lets the groups of four begin at 1'] },
    { name: 'Two over', in: { n: 1022 }, breaks: 'Code that gives n for every even n, or that adds the numbers up.', catches: ['Gives n for every even n', 'Adds the numbers up', 'Lets the groups of four begin at 1'] },
    { name: 'A multiple of four', in: { n: 100 }, breaks: 'Code that lets the groups of four begin at 1, or that adds the numbers up.', catches: ['Adds the numbers up', 'Lets the groups of four begin at 1'] },
    { name: 'A million and one', in: { n: 1000001 }, breaks: 'Code that lets the groups of four begin at 1, or that adds the numbers up.', catches: ['Adds the numbers up', 'Lets the groups of four begin at 1'] },
    { name: 'Four after 2 to the power of 35', size: 34359738372, make: () => ({ n: 34359738372 }), want: () => 34359738372, breaks: 'Code that looks at 32 switches only. Switch number 36 is on at the end.', catches: ['one-after-the-other', 'Looks at 32 switches only'] },
    { name: 'Forty switches', size: 1099511627776, make: () => ({ n: 1099511627776 }), want: () => 1099511627776, breaks: 'Code that looks at 32 switches only. Only the 41st one is on at the end.', catches: ['one-after-the-other', 'Looks at 32 switches only'] },
    { name: 'Random, size 1,000,000,000,000,000', size: 1000000000000000, make: 'random', breaks: 'Ways that are right but too slow. “Combine one after the other” runs out of time here.', catches: ['one-after-the-other', 'Adds the numbers up', 'Lets the groups of four begin at 1'] },
    { name: 'Hardest, size 1,000,000,000,000,000', size: 1000000000000000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Combine one after the other” runs out of time here.', catches: ['one-after-the-other', 'Adds the numbers up', 'Lets the groups of four begin at 1', 'Looks at 32 switches only'] },
  ],
  random: (r, n) => ({ n: n ? r.int(Math.ceil(n / 2), n) : r.int(1, 15) }),
  worst: (n) => ({ n }),
  approaches: [{ code: { js: `
function checkNumber(n) {
  const rest = n % 4;                //@ rest
  if (rest === 0) return n;          //@ zero
  if (rest === 1) return 1;          //@ one
  if (rest === 2) return n + 1;      //@ two
  return 0;                          //@ full
}
` } }],
}
