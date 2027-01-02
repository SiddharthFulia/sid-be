// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['greedy'],
  call: {
    name: 'largestFill',
    takes: {
      barrels: { type: 'int[]', label: 'Decilitres in each barrel', min: 1, max: 10000, least: 1, upTo: 1000, most: 6 },
      k: { type: 'int', label: 'Number of bottles', min: 1, max: 10000000, most: 12 },
    },
    gives: 'int',
  },
  examples: [
    { in: { barrels: [11, 26, 7, 18], k: 6 }, out: 8, why: 'With 8 decilitres in each, the barrels fill 1, 3, 0 and 2 bottles, which makes six. With 9 they fill 1, 2, 0 and 2, and that is one too few.' },
    { in: { barrels: [14, 14], k: 3 }, out: 7, why: 'With 7 in each there would even be enough for four bottles. With 8 every barrel fills only one.' },
    { in: { barrels: [2, 3], k: 6 }, out: 0, why: 'There are five decilitres for six bottles.' },
  ],
  hidden: [
    { name: 'One barrel, one bottle', in: { barrels: [9], k: 1 }, breaks: 'Leaving something in the barrel. The bottle may take all of it.' },
    { name: 'A barrel that is nearly empty', in: { barrels: [1, 30, 24], k: 4 }, breaks: 'Believing that no bottle can get more than the smallest barrel holds. This barrel can be left out.', catches: ['Never goes above the smallest barrel', 'Mixes the kinds'] },
    { name: 'Room for one bottle more', in: { barrels: [10, 10], k: 3 }, breaks: 'Looking for an amount that gives exactly three bottles. There is none: 6 gives two and 5 gives four.', catches: ['Wants exactly k bottles'] },
    { name: 'One barrel does it all', in: { barrels: [50, 3, 4], k: 5 }, breaks: 'Filling only one bottle from each barrel. Here all five come out of the first.', catches: ['Fills one bottle from each barrel', 'Never goes above the smallest barrel'] },
    { name: 'One decilitre is missing', in: { barrels: [3, 2, 4], k: 10 }, breaks: 'Beginning the search at 1 and never saying 0. Nine decilitres are not enough for ten bottles.', catches: ['Never says 0'] },
    { name: 'Just enough', in: { barrels: [3, 2, 4], k: 9 }, breaks: 'Stopping one too early. Every bottle gets exactly one decilitre, and nothing is left.' },
    { name: 'Nothing is left', in: { barrels: [12, 8], k: 5 }, breaks: 'A comparison that wants something to be left over. Both barrels get empty, and five bottles get 4 each.', catches: ['Fills one bottle from each barrel', 'Wants something left in the barrel'] },
    { name: 'Largest size, by chance', size: 1000, make: (r, n) => ({ barrels: r.ints(n, 1, 10000), k: r.int(2 * n, 20 * n) }), breaks: 'Dividing all the syrup by the number of bottles. A thousand rests add up to a lot, and none of them can be used.', catches: ['Mixes the kinds', 'Never goes above the smallest barrel'] },
    { name: 'Largest size, one more than barrels', size: 1000, make: 'worst', want: ({ barrels }) => Math.floor(barrels[0] / 2), breaks: 'Filling one from each and looking for the last one afterwards. All have to come down to half for it.', catches: ['Mixes the kinds', 'Fills one bottle from each barrel', 'Wants exactly k bottles'] },
    { name: 'A full barrel among 999 drops', size: 1000, make: (r, n) => ({ barrels: Array(n).fill(1).with(r.int(0, n - 1), 10000), k: 3 }), want: () => 3333, breaks: 'Counting the drops as well. Almost a thousand decilitres lie in barrels that fill no bottle.', catches: ['Mixes the kinds', 'Never goes above the smallest barrel', 'Fills one bottle from each barrel'] },
    { name: 'Largest size, more bottles than syrup', size: 1000, make: (r, n) => ({ barrels: r.ints(n, 1, 9000), k: 10000 * n }), want: () => 0, breaks: 'Taking for granted that there is an amount. Not even one decilitre for each bottle is there.', catches: ['Never says 0'] },
    { name: 'Ten million bottles', size: 1000, make: (r, n) => ({ barrels: Array(n).fill(10000), k: 10000 * n }), want: () => 1, breaks: 'Losing a single bottle somewhere. There are as many decilitres as bottles, so every one of them counts.', catches: ['Wants something left in the barrel'] },
  ],
  random: (r, n = r.int(1, 5)) => (n > 8 ? { barrels: r.ints(n, 1, 10000), k: r.int(1, 30 * n) } : { barrels: r.ints(n, 1, r.pick([6, 15, 30])), k: r.int(1, r.pick([4, 12])) }),
  worst: (n) => ({ barrels: Array(n).fill(10000), k: n + 1 }),
  approaches: [{ code: { js: `
function largestFill(barrels, k) {
  let total = 0;
  for (const barrel of barrels) total += barrel;
  let lo = 0, hi = Math.floor(total / k);   //@ begin
  while (lo < hi) {
    const amount = Math.floor((lo + hi + 1) / 2);   //@ middle
    if (countBottles(barrels, amount) >= k) lo = amount;   //@ enough
    else hi = amount - 1;                   //@ few
  }
  return lo;                                //@ done
}

function countBottles(barrels, amount) {
  let full = 0;
  for (const barrel of barrels) full += Math.floor(barrel / amount);   //@ count
  return full;
}
` } }],
}
