// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  call: {
    name: 'countQueens',
    takes: { n: { type: 'int', label: 'Size of the board', min: 1, max: 10, most: 5 } },
    gives: 'int',
  },
  examples: [
    { in: { n: 4 }, out: 2, why: 'With the queens of the four rows in the columns 1, 3, 0, 2, and the mirror image 2, 0, 3, 1.' },
    { in: { n: 3 }, out: 0, why: 'A queen in the middle attacks everything. From any other square only one more queen fits.' },
    { in: { n: 1 }, out: 1, why: 'One queen on one square has nobody to attack.' },
  ],
  hidden: [
    { name: 'Two queens', in: { n: 2 }, breaks: 'Code that checks only one diagonal.', catches: ['Checks only one diagonal'] },
    { name: 'Five queens', in: { n: 5 }, breaks: 'Code that does not take the queen back.', catches: ['Does not take the queen back', 'Checks only one diagonal', 'Says whether there is a way, not how many'] },
    { name: 'Six queens', in: { n: 6 }, breaks: 'Code that says whether there is a way, not how many.', catches: ['Does not take the queen back', 'Checks only one diagonal', 'Says whether there is a way, not how many'] },
    { name: 'Seven queens', in: { n: 7 }, breaks: 'Code that does not take the queen back.', catches: ['Does not take the queen back', 'Checks only one diagonal', 'Says whether there is a way, not how many'] },
    { name: 'The usual chess board', in: { n: 8 }, breaks: 'Code that says whether there is a way, not how many.', catches: ['Does not take the queen back', 'Checks only one diagonal', 'Says whether there is a way, not how many'] },
    { name: 'Ten queens', in: { n: 10 }, breaks: 'Code that checks only one diagonal, or that does not take the queen back.', catches: ['Does not take the queen back', 'Checks only one diagonal', 'Says whether there is a way, not how many'] },
  ],
  random: (r) => ({ n: r.int(1, 5) }),
  approaches: [{ code: { js: `
function countQueens(n) {
  const full = (1 << n) - 1;

  function place(columns, left, right) {
    if (columns === full) return 1;                        //@ found
    let ways = 0;
    let free = full & ~(columns | left | right);           //@ free
    while (free) {
      const bit = free & -free;                            //@ free
      free ^= bit;
      ways += place(columns | bit, (left | bit) >> 1, (right | bit) << 1);   //@ place
    }
    return ways;
  }

  return place(0, 0, 0);                                   //@ begin end
}
` } }],
}
