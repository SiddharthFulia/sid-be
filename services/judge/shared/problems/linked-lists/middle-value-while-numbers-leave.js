// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const odd = (n) => (n % 2 ? n : Math.max(1, n - 1))
export default {
  level: 'hard',
  sections: ['sorting', 'heaps'],
  call: {
    name: 'middleWeights',
    takes: {
      weights: { type: 'int[]', label: 'Weight of each pumpkin', min: 1, max: 1000000000, least: 1, upTo: 99999, most: 8 },
      sold: { type: 'int[]', label: 'Sold ones, two per customer', min: 0, max: 99998, least: 0, upTo: 99998, most: 8 },
    },
    gives: 'int[]',
    valid({ weights, sold }) {
      if (weights.length % 2 === 0) return 'There has to be an odd number of pumpkins.'
      if (sold.length % 2) return 'Every customer buys two, so the list of the sold ones has an even length.'
      if (sold.some((i) => i >= weights.length)) return 'A pumpkin with this number does not exist.'
      if (new Set(sold).size < sold.length) return 'No pumpkin can be sold twice.'
    },
  },
  examples: [
    { in: { weights: [9, 7, 12, 4, 4], sold: [0, 1, 4, 3] }, out: [7, 4, 12], why: 'In order: 4, 4, 7, 9, 12, the middle is 7. The 9 and the 7 go, 4, 4, 12 stay, and the middle is 4. Then both fours go and 12 is left alone.' },
    { in: { weights: [5, 1, 8, 6, 3, 2, 7], sold: [1, 2, 5, 4] }, out: [5, 5, 6], why: 'The lightest and the heaviest go first, which leaves the middle where it is. Then 2 and 3 go, both lighter than the 5, and 5, 6, 7 are left.' },
    { in: { weights: [6], sold: [] }, out: [6], why: 'One pumpkin and no customer. The sign shows its weight.' },
  ],
  hidden: [
    { name: 'A quiet day', in: { weights: [1], sold: [] }, breaks: 'Code that reads the first customer without asking whether there is one. The list has one sign even if nothing is sold.' },
    { name: 'As heavy as the middle one', in: { weights: [2, 4, 4], sold: [1, 2] }, breaks: 'Telling the side by the weight. Both sold ones weigh 4 like the middle one, but one of them is the middle one and the other lies behind it.', catches: ['Compares weights instead of places in the row'] },
    { name: 'The middle one and a heavier one', in: { weights: [10, 20, 30, 40, 50], sold: [2, 4] }, breaks: 'Going on to the next heavier one whenever the middle is sold. Here 10, 20 and 40 are left, so the middle moves to the lighter side.', catches: ['Always goes to the heavier side when the middle one is sold'] },
    { name: 'Two light ones at once', in: { weights: [1, 2, 3, 4, 5], sold: [0, 1] }, breaks: 'One step for each pumpkin that is missing on the light side. Two fewer on one side shift the middle by one place, not by two.', catches: ['Moves one step for each pumpkin sold'] },
    { name: 'The neighbours are gone already', in: { weights: [1, 2, 3, 4, 5, 6, 7], sold: [4, 1, 0, 2] }, breaks: 'Moving the finger one place on in the sorted row without asking who is still there. Beside the 4 lay the 5, and it was sold to the first customer.', catches: ['Steps onto pumpkins that are sold'] },
    { name: 'Four of one weight', in: { weights: [5, 5, 5, 8, 9, 5, 7], sold: [0, 3, 1, 2] }, breaks: 'Telling lighter from heavier by the weight. Four pumpkins weigh the same as the middle one, and some of them lie before it in the row.', catches: ['Compares weights instead of places in the row'] },
    { name: 'The smallest and the largest weight', in: { weights: [1000000000, 1, 999999999], sold: [0, 1] }, breaks: 'A table with one counter for every weight. It would need a billion counters for three pumpkins.', catches: ['Takes the middle number, not the middle weight'] },
    { name: 'Sold from the outside in', in: { weights: [6, 5, 4, 3, 2, 1, 7], sold: [5, 6, 4, 0, 3, 1] }, breaks: 'Moving the finger after every customer. Each one takes the lightest and the heaviest, one from each side, so the middle never changes.', catches: ['Takes the middle number, not the middle weight'] },
    { name: 'Largest size, the light ones first', size: 99999, make: 'worst', breaks: 'Sorting what is left after every customer. And a finger that goes one place on without asking lands on pumpkins that were sold long ago.', catches: ['sort-again', 'Steps onto pumpkins that are sold', 'Moves one step for each pumpkin sold'] },
    { name: 'Largest size, all weigh the same', size: 99999, make: (r, n, odd = n - 1 + (n % 2)) => ({ weights: Array(odd).fill(3), sold: r.shuffle(range(0, odd)).slice(0, odd - 1) }), want: ({ sold }) => Array(sold.length / 2 + 1).fill(3), breaks: 'Sorting again each time. Equal weights do not make that any shorter: 49,999 times the whole rest.', catches: ['sort-again'] },
    { name: 'Largest size, by chance', size: 99999, make: 'random', breaks: 'Anything that touches all remaining pumpkins for each customer, and every small mistake with the finger adds up over 49,999 sales.', catches: ['sort-again', 'Takes the middle number, not the middle weight', 'Always goes to the heavier side when the middle one is sold', 'Steps onto pumpkins that are sold'] },
  ],
  random(r, n = r.int(1, 8)) {
    const m = odd(n), all = r.shuffle(range(0, m))
    return { weights: r.ints(m, 1, n > 8 ? 1000000000 : r.pick([4, 30])), sold: all.slice(0, n > 8 ? m - 1 : 2 * r.int(0, (m - 1) / 2)) }
  },
  worst(n) {
    const m = odd(n)
    return { weights: range(1, m + 1), sold: range(0, m).filter((i) => i !== m >> 1) }
  },
  approaches: [{ code: { js: `
function middleWeights(weights, sold) {
  const n = weights.length, place = Array(n);
  const order = weights.map((_, i) => i).sort((a, b) => weights[a] - weights[b]);   //@ sort
  order.forEach((pumpkin, at) => { place[pumpkin] = at + 1; });       //@ sort
  const lighter = Array.from({ length: n + 2 }, (_, at) => at - 1);   //@ chain
  const heavier = Array.from({ length: n + 2 }, (_, at) => at + 1);   //@ chain
  let middle = (n + 1) / 2;                                           //@ start
  const signs = [weights[order[middle - 1]]];                         //@ start
  for (let i = 0; i < sold.length; i += 2) {
    const a = place[sold[i]], b = place[sold[i + 1]];                 //@ pair
    const low = Math.min(a, b), high = Math.max(a, b);                //@ pair
    if (high <= middle) middle = heavier[middle];                     //@ pair right
    else if (low >= middle) middle = lighter[middle];                 //@ other left
    for (const at of [low, high]) {                                   //@ leave
      heavier[lighter[at]] = heavier[at];                             //@ leave
      lighter[heavier[at]] = lighter[at];                             //@ leave
    }
    signs.push(weights[order[middle - 1]]);                           //@ write
  }
  return signs;                                                       //@ end
}
` } }],
}
