// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['numbers'],
  call: {
    name: 'wholeRoot',
    takes: { n: { type: 'long', label: 'Number of tiles', min: 0, max: 100000000000000, most: 99 } },
    gives: 'int',
  },
  examples: [
    { in: { n: 32 }, out: 5, why: '5 rows of 5 need 25 tiles, and 7 are left. For 6 rows of 6 you would need 36.' },
    { in: { n: 49 }, out: 7, why: '7 times 7 is 49, so no tile is left over.' },
    { in: { n: 3 }, out: 1, why: 'Two rows of two would need 4 tiles. One of the three is laid.' },
  ],
  hidden: [
    { name: 'No tiles', in: { n: 0 }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'One tile', in: { n: 1 }, breaks: 'Code that does not count a square that uses up all tiles.', catches: ['Does not count a square that uses up all tiles'] },
    { name: 'One less than a square', in: { n: 24 }, breaks: 'Code that rounds the root to the nearest whole number.', catches: ['Rounds the root to the nearest whole number', 'Takes half of n for the root'] },
    { name: 'One more than a square', in: { n: 82 }, breaks: 'Code that takes half of n for the root.', catches: ['Takes half of n for the root'] },
    { name: 'A square of four', in: { n: 4 }, breaks: 'Code that does not count a square that uses up all tiles.', catches: ['Does not count a square that uses up all tiles'] },
    { name: 'The largest square in 32 bits', in: { n: 2147395600 }, breaks: 'Code that works out the square with 32 bits only.', catches: ['Does not count a square that uses up all tiles', 'Works out the square with 32 bits only', 'Takes half of n for the root'] },
    { name: 'One more than 32 bits can hold', in: { n: 2147483648 }, breaks: 'Code that rounds the root to the nearest whole number, or that works out the square with 32 bits only.', catches: ['Rounds the root to the nearest whole number', 'Works out the square with 32 bits only', 'Takes half of n for the root'] },
    { name: 'One less than the largest', in: { n: 99999999999999 }, breaks: 'Code that takes half of n for the root, or that rounds the root to the nearest whole number.', catches: ['Rounds the root to the nearest whole number', 'Works out the square with 32 bits only', 'Takes half of n for the root'] },
    { name: 'The largest n', in: { n: 100000000000000 }, breaks: 'Code that does not count a square that uses up all tiles, or that works out the square with 32 bits only.', catches: ['Does not count a square that uses up all tiles', 'Works out the square with 32 bits only', 'Takes half of n for the root'] },
    { name: 'Random, size 1,000,000,000,000', size: 1000000000000, make: 'random', breaks: 'Code that takes half of n for the root, or that works out the square with 32 bits only.', catches: ['Works out the square with 32 bits only', 'Takes half of n for the root'] },
    { name: 'Hardest, size 1,000,000,000,000', size: 1000000000000, make: 'worst', breaks: 'Code that does not count a square that uses up all tiles, or that takes half of n for the root.', catches: ['Does not count a square that uses up all tiles', 'Works out the square with 32 bits only', 'Takes half of n for the root'] },
  ],
  random: (r, n) => ({ n: n ? r.int(Math.floor(n / 2), n) : r.int(0, 99) }),
  worst: (n) => ({ n }),
  approaches: [{ code: { js: `
function wholeRoot(n) {
  if (n === 0) return 0;                    //@ empty
  let side = n;                             //@ begin
  while (side > Math.floor(n / side)) {
    side = Math.floor((side + Math.floor(n / side)) / 2);   //@ mean
  }
  return side;                              //@ done
}
` } }],
}
