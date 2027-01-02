// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const numbers = (n, step = 7) => Array.from({ length: n }, (_, i) => (i * step) % 997 + 1)
export default {
  level: 'medium',
  call: {
    name: 'countMembers',
    takes: { root: { type: 'tree', label: 'Members, row by row', min: 1, max: 1000000, upTo: 100000, most: 15 } },
    gives: 'int',
    valid: ({ root }) => (root.includes(null) ? 'Members: a chain has no gaps, so leave out every null.' : undefined),
  },
  examples: [
    { in: { root: [50, 20, 80, 70, 35, 45, 90, 11, 62, 28, 57, 33] }, out: 12, why: 'The three upper rows are full: 1, 2 and 4 members. In the lowest row 5 of 8 places are taken.' },
    { in: { root: [16, 24, 32, 40, 48, 56, 64] }, out: 7, why: 'Here the lowest row is full as well: 1, 2 and 4 members.' },
    { in: { root: [] }, out: 0, why: 'A club without members has no chain.' },
  ],
  hidden: [
    { name: 'One member', in: { root: [5] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Two members', in: { root: [5, 9] }, breaks: 'Code that takes the lowest row for full.', catches: ['Takes the lowest row for full', 'Does not count the member where it splits'] },
    { name: 'The first one alone in a new row', in: { root: [31, 14, 27, 65, 48, 72, 53, 86] }, breaks: 'Code that does not count the member where it splits.', catches: ['Takes the lowest row for full', 'Does not count the member where it splits'] },
    { name: 'One place left in the lowest row', in: { root: [12, 25, 38, 41, 54, 67, 71, 84, 97, 13, 26, 39, 42, 55] }, breaks: 'Code that takes the lowest row for full, or that does not count the member where it splits.', catches: ['Takes the lowest row for full', 'Does not count the member where it splits'] },
    { name: 'Exactly half of the lowest row', in: { root: [9, 8, 7, 6, 5] }, breaks: 'Code that reads the digits of the place from the back.', catches: ['Takes the lowest row for full', 'Does not count the member where it splits', 'Reads the digits of the place from the back'] },
    { name: 'One more than half', in: { root: [9, 8, 7, 6, 5, 4] }, breaks: 'Code that takes the lowest row for full, or that does not count the member where it splits.', catches: ['Takes the lowest row for full', 'Does not count the member where it splits'] },
    { name: 'Four full rows', in: { root: [3, 1, 4, 1, 5, 9, 2, 6, 5, 3, 5, 8, 9, 7, 9] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'All with the same number', in: { root: [7, 7, 7, 7, 7, 7, 7, 7, 7, 7] }, breaks: 'Code that reads the digits of the place from the back, or that takes the lowest row for full.', catches: ['Takes the lowest row for full', 'Does not count the member where it splits', 'Reads the digits of the place from the back'] },
    { name: '10 full rows', in: { root: numbers(1023) }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: '10 full rows and one member', in: { root: numbers(1024) }, breaks: 'Code that does not count the member where it splits, or that takes the lowest row for full.', catches: ['Takes the lowest row for full', 'Does not count the member where it splits'] },
    { name: 'The largest number, three members', in: { root: [1000000, 999999, 1] }, breaks: 'Code that takes the largest number for the number of members.' },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Code that reads the digits of the place from the back, or that does not count the member where it splits.', catches: ['Takes the lowest row for full', 'Does not count the member where it splits', 'Reads the digits of the place from the back'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Code that reads the digits of the place from the back, or that takes the lowest row for full.', catches: ['Takes the lowest row for full', 'Does not count the member where it splits', 'Reads the digits of the place from the back'] },
  ],
  random: (r, n = r.int(1, 15)) => ({ root: Array.from({ length: n }, () => r.int(1, 99)) }),
  worst: (n) => ({ root: numbers(n) }),
  approaches: [{ code: { js: `
function countMembers(root) {
  if (!root) return 0;                                                 //@ none
  let left = 0, right = 0;
  for (let node = root; node; node = node.left) { left++; }            //@ edges
  for (let node = root; node; node = node.right) { right++; }          //@ edges
  if (left === right) return 2 ** left - 1;                            //@ full
  return 1 + countMembers(root.left) + countMembers(root.right);       //@ split
}
` } }],
}
