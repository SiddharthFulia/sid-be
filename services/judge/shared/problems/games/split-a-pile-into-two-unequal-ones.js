// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'hard',
  sections: ['dp-sequences'],
  call: {
    name: 'winningSplits',
    takes: { heaps: { type: 'int[]', label: 'Nuts in each heap', min: 1, max: 3000, least: 1, upTo: 1000, most: 4 } },
    gives: 'int',
  },
  examples: [
    { in: { heaps: [5, 6] }, out: 2, why: 'Two of the four possible turns win: the 5 into 2 and 3, or the 6 into 1 and 5. In the second case two heaps of 5 lie there, and you can copy each turn of your brother.' },
    { in: { heaps: [11] }, out: 2, why: 'Good are 1 and 10, and 4 and 7. The splits into 2 and 9, 3 and 8, 5 and 6 all lose.' },
    { in: { heaps: [4, 7] }, out: 0, why: 'Each of the four turns leaves a table from which your brother can win.' },
    { in: { heaps: [2, 3, 2] }, out: 1, why: 'Only the 3 can be split, into 1 and 2. That is the last turn of the game.' },
  ],
  hidden: [
    { name: 'One nut', in: { heaps: [1] }, breaks: 'Code that looks for the first split without asking whether there is one.' },
    { name: 'Two nuts', in: { heaps: [2] }, breaks: 'Splitting 2 into 1 and 1. The parts would be equally large, so there is no turn at all.', catches: ['Allows equal halves'] },
    { name: 'Two heaps that are won alone', in: { heaps: [3, 3] }, breaks: 'Believing that one heap that is won makes the whole table won. Here the other 3 answers the first one.', catches: ['Asks each heap alone'] },
    { name: 'The worth is no size', in: { heaps: [8, 3] }, breaks: 'Taking the number of nuts for the worth, as with piles from which nuts are taken away.', catches: ['Plays as with piles of stones'] },
    { name: 'Four good splits of one heap', in: { heaps: [13, 3] }, breaks: 'Trusting the pattern 1, 0, 2 that the worths show from 3 to 12 nuts. At 13 it ends, and this table looks lost.', catches: ['Trusts the pattern 1, 0, 2', 'Counts one turn for each heap'] },
    { name: 'Two parts of equal worth', in: { heaps: [2, 9] }, breaks: 'Adding the worths of the two parts. 3 and 6 are worth 1 each, and side by side they cancel out.', catches: ['Adds the worths of two parts'] },
    { name: 'The parts in either order', in: { heaps: [9, 4, 1] }, breaks: 'Counting 1 and 8 once more as 8 and 1. That is the same turn.', catches: ['Counts each split twice'] },
    { name: 'One heap of 3,000', size: 3000, make: (r, n) => ({ heaps: [n] }), breaks: 'Following every game to its end. Even a single heap breaks up in more ways than can be counted.', catches: ['play-every-table', 'Trusts the pattern 1, 0, 2'] },
    { name: 'Most heaps, each size twice', size: 1000, make: (r, n) => { const half = r.ints(n >> 1, 1, 3000); return { heaps: r.shuffle([...half, ...half]) } }, want: () => 0, breaks: 'Any judgement by single heaps. Nearly all of them are won alone, but together they cancel out.', catches: ['play-every-table', 'Asks each heap alone'] },
    { name: 'Most heaps, by chance', size: 1000, make: (r, n) => ({ heaps: r.ints(n, 1, 3000) }), breaks: 'Keeping whole tables in memory. The worths of 3,000 sizes are enough to judge every one of them.', catches: ['play-every-table', 'Adds the worths of two parts', 'Counts each split twice'] },
    { name: 'Most heaps, all large', size: 1000, make: (r, n) => ({ heaps: [...Array(n - 1).fill(3000), 2999] }), breaks: 'Working out the worth of a size again for each heap. 1,000 times 2 million looks are too many.', catches: ['play-every-table'] },
  ],
  random: (r, n) => ({ heaps: n ? r.ints(n, 1, 3000) : r.ints(r.int(1, 3), 1, r.pick([6, 9, 13])) }),
  approaches: [{ code: { js: `
function winningSplits(heaps) {
  const worth = Array(Math.max(...heaps) + 1).fill(0);   //@ begin
  for (let size = 3; size < worth.length; size++) {
    const seen = new Set();
    for (let a = 1; 2 * a < size; a++) seen.add(worth[a] ^ worth[size - a]);   //@ seen
    while (seen.has(worth[size])) worth[size]++;     //@ worth
  }
  let total = 0, count = 0;
  for (const heap of heaps) total ^= worth[heap];    //@ total
  for (const heap of heaps) {
    const goal = total ^ worth[heap];                //@ goal
    for (let a = 1; 2 * a < heap; a++) {
      if ((worth[a] ^ worth[heap - a]) === goal) count++;   //@ count
    }
  }
  return count;                                      //@ end
}
` } }],
}
