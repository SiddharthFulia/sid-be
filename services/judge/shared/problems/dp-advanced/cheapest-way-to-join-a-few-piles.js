// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['dp-grids'],
  call: {
    name: 'fewestSeconds',
    takes: { piles: { type: 'int[]', label: 'Sheets in each pile', min: 1, max: 1000, least: 1, upTo: 9, most: 5 } },
    gives: 'int',
  },
  examples: [
    { in: { piles: [3, 4, 2, 5] }, out: 28, why: '3 and 4 take 7 seconds, 2 and 5 take 7 more, and the two new piles take 14. To begin with 4 and 2, the smallest pair, ends at 29.' },
    { in: { piles: [2, 3, 5, 9] }, out: 34, why: 'From the left: 5, then 10, then 19 seconds.' },
    { in: { piles: [8, 1, 1, 8, 1] }, out: 40, why: '1 and 1 take 2 seconds, 8 and 1 at the end take 9. Then 8 and 2 take 10, and the last two piles 19. No other order takes less.' },
    { in: { piles: [7] }, out: 0, why: 'There is one pile already, so the machine stays off.' },
  ],
  hidden: [
    { name: 'Two piles', in: { piles: [5, 6] }, breaks: 'Counting only what happens before the last joining. It has to be paid too.', catches: ['Leaves out the last joining'] },
    { name: 'A small pile between large ones', in: { piles: [9, 2, 8, 1, 7] }, breaks: 'Putting the two smallest piles together. 2 and 1 are no neighbours, and the pages would be in the wrong order.', catches: ['Joins the two smallest piles, wherever they lie'] },
    { name: 'The smallest pair is a trap', in: { piles: [5, 3, 4, 6] }, breaks: 'Always taking the smallest pair of neighbours. After 3 and 4 the 5 has to go with 7.', catches: ['Always joins the smallest pair of neighbours'] },
    { name: 'The heavy pile on the left', in: { piles: [50, 1, 1, 1, 1, 1] }, breaks: 'Beginning on the left. The 50 sheets would be counted five times.', catches: ['Goes from left to right', 'Cuts in the middle'] },
    { name: 'The heavy pile on the right', in: { piles: [1, 1, 1, 1, 1, 50] }, breaks: 'Cutting in the middle of the row. Here the last joining belongs in front of the last pile.', catches: ['Cuts in the middle'] },
    { name: 'Nine piles, all equal', in: { piles: [1, 1, 1, 1, 1, 1, 1, 1, 1] }, breaks: 'An even row is best joined in pairs, and with nine piles one is always left over.', catches: ['Goes from left to right'] },
    { name: 'Nine piles, large ones', in: { piles: [1000, 999, 1000, 998, 1000, 997, 1000, 996, 1000] }, breaks: 'A table or a start value that is too small for the largest numbers.', catches: ['Goes from left to right', 'Leaves out the last joining'] },
    { name: 'Nine piles, up and down', in: { piles: [13, 2, 11, 24, 9, 6, 7, 8, 5] }, breaks: 'Any rule that looks only at the next joining. Here none of them comes to the best sum.', catches: ['Goes from left to right', 'Cuts in the middle', 'Joins the two smallest piles, wherever they lie'] },
    { name: 'Most piles, by chance', size: 9, make: 'random', breaks: 'Nine piles of up to 1,000 sheets.', catches: ['Goes from left to right'] },
  ],
  random: (r, n) => (n ? { piles: r.ints(Math.min(9, n), 1, 1000) } : { piles: r.ints(r.int(1, 5), 1, r.pick([4, 9, 30])) }),
  worst: (n) => ({ piles: range(0, Math.min(9, n)).map((i) => 1 + ((i * 7) % 10)) }),
  approaches: [{ code: { js: `
function fewestSeconds(piles) {
  const known = piles.map(() => []);
  function cost(a, b) {
    if (a === b) return 0;                     //@ one
    if (known[a][b] === undefined) {
      let sheets = 0, least = Infinity;
      for (let i = a; i <= b; i++) sheets += piles[i];
      for (let c = a; c < b; c++) {
        least = Math.min(least, cost(a, c) + cost(c + 1, b));   //@ cuts
      }
      known[a][b] = sheets + least;            //@ best
    }
    return known[a][b];
  }
  return cost(0, piles.length - 1);            //@ end
}
` } }],
}
