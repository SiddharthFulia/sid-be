// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const turn = (list, k) => [...list.slice(k), ...list.slice(0, k)]
const byWeight = (list) => list.sort((a, b) => a - b)
export default {
  level: 'easy',
  sections: ['sorting'],
  call: {
    name: 'laidByWeight',
    takes: { weights: { type: 'int[]', label: 'Weights, once round', min: 1, max: 1000000000, least: 1, upTo: 200000, most: 8 } },
    gives: 'bool',
  },
  examples: [
    { in: { weights: [5, 7, 9, 2, 3, 6] }, out: false, why: 'It looks as if the order began at 2: 2, 3, 6. But then the circle goes on with 5, which is lighter than 6. No other beginning works either.' },
    { in: { weights: [9, 2, 4, 4, 5, 6, 8] }, out: true, why: 'Begin with the 2: then it goes 2, 4, 4, 5, 6, 8, 9. Two equal weights side by side are fine.' },
    { in: { weights: [2, 2, 5, 8] }, out: true, why: 'You happened to begin at the right stone. Only the way from the last one back to the first goes down.' },
  ],
  hidden: [
    { name: 'One stone', in: { weights: [7] }, breaks: 'Asking for exactly one step down. A single stone has none, and it is in order.', catches: ['Asks for exactly one step down'] },
    { name: 'Two stones, the lighter one first', in: { weights: [2, 9] }, breaks: 'Looking for a step down inside the list only. Here the list was not turned at all, so there is none.', catches: ['Rejects a list that was not turned'] },
    { name: 'All equally heavy', in: { weights: [4, 4, 4, 4] }, breaks: 'Taking equal neighbours for a step down. That would make four of them here.', catches: ['Takes equal neighbours for a step down', 'Asks for exactly one step down'] },
    { name: 'The lightest stone twice', in: { weights: [1, 4, 1] }, breaks: 'Beginning at the first of the lightest stones. Only the other one works: 1, 1, 4.', catches: ['Begins at the first of the lightest'] },
    { name: 'One stone too heavy', in: { weights: [2, 3, 9, 4, 5] }, breaks: 'Counting steps down inside the list only. There is one behind the 9, and a second where the 5 meets the 2.', catches: ['Forgets the step from the last to the first'] },
    { name: 'Two steps down, good ends', in: { weights: [6, 8, 2, 5, 1, 3] }, breaks: 'Stopping at the first step down and then comparing only the two ends of the list. The 5 and the 1 are never looked at.', catches: ['Compares only the ends after the first step down'] },
    { name: 'The first step leads down', in: { weights: [8, 3, 6, 7, 9] }, breaks: 'A loop that begins at the second stone and never compares the first two. One of the two steps down is between them.', catches: ['Forgets the step from the last to the first'] },
    { name: 'From heavy to light', in: { weights: [9, 7, 4, 2] }, breaks: 'Code that is content when there is some order. Going round the other way is not allowed.' },
    { name: 'Lightest and heaviest weight', in: { weights: [1000000000, 1, 1, 1000000000] }, breaks: 'Comparing with “not heavier” where the circle closes. Two equal stones meet there.', catches: ['Takes equal neighbours for a step down'] },
    { name: 'Largest size, turned half way', size: 200000, make: (r, n) => ({ weights: turn(byWeight(r.ints(n, 1, 1000000000)), n >> 1) }), want: () => true, breaks: 'Trying every beginning. The right one comes only after 100,000 others, and each of those walks up to the same step down.', catches: ['every-beginning'] },
    { name: 'Largest size, two sorted halves', size: 200000, make: 'worst', want: () => false, breaks: 'Forgetting where the circle closes. Inside the list only one step leads down, the second one is between its ends.', catches: ['every-beginning', 'Forgets the step from the last to the first'] },
    { name: 'Largest size, a single stone too light', size: 200000, make: (r, n) => { const weights = turn(range(0, n).map((i) => 2 * i + 3), n >> 1); weights[n - 2] = 1; return { weights } }, want: () => false, breaks: 'Code that is sure after the first step down. The wrong stone is the last but one, and the ends of the list look fine.', catches: ['every-beginning', 'Compares only the ends after the first step down'] },
    { name: 'Largest size, equal weights', size: 200000, make: (r, n) => ({ weights: turn(byWeight(r.ints(n, 1, 3)), Math.min(1000, n >> 1)) }), want: () => true, breaks: 'Searching the lightest stone to begin there. Tens of thousands are equally light, and the first in the list is the wrong one.', catches: ['Begins at the first of the lightest', 'every-beginning'] },
    { name: 'Largest size, in no order', size: 200000, make: (r, n) => ({ weights: r.ints(n, 1, 1000000000) }), want: () => false, breaks: 'Code that builds all 200,000 turned lists before it looks at them: 40 billion numbers.' },
  ],
  random(r, n = r.int(1, 8)) {
    const weights = turn(byWeight(r.ints(n, 1, n > 8 ? 1000000000 : 9)), r.int(0, n - 1))
    if (r.chance(0.7)) weights[r.int(0, n - 1)] = n > 8 ? r.pick(weights) : r.int(1, 9)
    return { weights }
  },
  worst: (n) => ({ weights: range(0, n).map((i) => 1 + (i % Math.ceil(n / 2))) }),
  approaches: [{ code: { js: `
function laidByWeight(weights) {
  const n = weights.length;
  let falls = 0;                                     //@ begin
  for (let i = 0; i < n; i++) {
    if (weights[(i + 1) % n] < weights[i]) falls++;  //@ look fall
  }
  return falls <= 1;                                 //@ end
}
` } }],
}
