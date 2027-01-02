// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['dp-grids'],
  call: {
    name: 'waysToFill',
    takes: { columns: { type: 'int', label: 'Columns', min: 1, max: 1000000, most: 8 } },
    gives: 'int',
  },
  examples: [
    { in: { columns: 4 }, out: 11, why: 'In 9 fillings a straight cut divides the box in the middle: 3 ways on the left times 3 on the right. In 2 more, dominoes lie across the middle.' },
    { in: { columns: 3 }, out: 0, why: 'Three columns make 9 cells. Every domino takes two of them, so one cell is always left over.' },
    { in: { columns: 6 }, out: 41, why: 'Counted by the last part of the box that no cut divides: 3 · 11 with two columns, 2 · 3 with four, 2 with all six.' },
  ],
  hidden: [
    { name: 'One column', in: { columns: 1 }, breaks: 'Starting the table with 1 for a single column. Three cells cannot be covered by dominoes.', catches: ['Fills odd boxes as well'] },
    { name: 'Two columns', in: { columns: 2 }, breaks: 'The shortest box that works. A loop that begins at 4 columns has to know the 3 ways already.' },
    { name: 'Eight columns', in: { columns: 8 }, breaks: 'Shapes that reach over six or eight columns without a cut. There are two of each length.', catches: ['Knows only the cuts after two columns', 'Forgets long shapes', 'Counts an empty box as 0 ways'] },
    { name: 'Odd and long', in: { columns: 999 }, breaks: 'Passing over odd numbers only for small boxes. The answer is 0 for each of them.', catches: ['Fills odd boxes as well'] },
    { name: 'Too large for the first time', in: { columns: 32 }, breaks: 'Forgetting the remainder. Up to 30 columns the number itself is the answer, here it is 1,117,014,753.', catches: ['Forgets long shapes'] },
    { name: 'A difference below 0', in: { columns: 40 }, breaks: 'A remainder after a subtraction. 4 · a − b can be below 0, although the real numbers never are.', catches: ['Returns a remainder below 0'] },
    { name: 'More digits than a decimal keeps', in: { columns: 60 }, breaks: 'Taking the remainder only at the end. The number has 18 digits, and a 64-bit decimal is exact for 15 of them.', catches: ['Takes the remainder only at the end', 'Returns a remainder below 0'] },
    { name: 'A thousand columns', in: { columns: 1000 }, breaks: 'The same with a number of 286 digits. Every step of the way needs its remainder.', catches: ['Takes the remainder only at the end'] },
    { name: 'Most columns', size: 1000000, make: (r, n) => ({ columns: n - (n % 2) }), breaks: 'Adding up all shorter boxes again for each length. Half a million lengths times a quarter of a million on average.', catches: ['cut-off-the-last-part', 'Takes the remainder only at the end', 'Returns a remainder below 0'] },
    { name: 'Most columns but one', size: 999999, make: (r, n) => ({ columns: n - 1 + (n % 2) }), want: () => 0, breaks: 'Odd again. Whoever has a table for both kinds of boxes finds the 0 in it without asking.', catches: ['Fills odd boxes as well'] },
  ],
  random: (r, n) => ({ columns: n || r.int(1, 8) }),
  worst: (n) => ({ columns: n - (n % 2) }),
  approaches: [{ code: { js: `
function waysToFill(columns) {
  const p = 1000000007;
  if (columns % 2 === 1) return 0;             //@ odd
  let before = 1, now = 1;                     //@ start
  for (let c = 2; c <= columns; c += 2) {
    [before, now] = [now, (4 * now - before + p) % p];   //@ next
  }
  return now;                                  //@ end
}
` } }],
}
