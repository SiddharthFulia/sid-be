// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['binary-search', 'offline-methods'],
  call: {
    name: 'labelStones',
    takes: { weights: { type: 'int[]', label: 'Weights', min: 1, max: 1000000000, least: 0, upTo: 100000, most: 8 } },
    gives: 'int[]',
  },
  examples: [
    { in: { weights: [40, 10, 70, 10, 30, 70, 40] }, out: [3, 1, 4, 1, 2, 4, 3], why: 'There are four different weights: 10, 30, 40 and 70. They get 1, 2, 3 and 4. Both stones of 10 share the 1, and the 30 still gets a 2.' },
    { in: { weights: [900, 5, 1000] }, out: [2, 1, 3], why: 'How far apart the weights are does not matter, only their order.' },
    { in: { weights: [66, 66, 66] }, out: [1, 1, 1], why: 'There is only one weight, so there is only one label.' },
  ],
  cases: [
    { name: 'No stones', in: { weights: [] } },
    { name: 'One heavy stone', in: { weights: [5000] } },
    { name: 'Rising, all different', in: { weights: [2, 3, 5, 8, 9] } },
    { name: 'Falling, all different', in: { weights: [9, 8, 5, 3, 2] } },
    { name: 'Many equal light stones', in: { weights: [1, 1, 1, 1, 6, 2] } },
    { name: 'Weights of one, two and three digits', in: { weights: [9, 100, 10, 90, 1] } },
    { name: 'Smallest and largest weight', in: { weights: [1000000000, 1, 999999999, 2, 1000000000] } },
  ],
  large: [1000, 100000],
  random(r, n) { const top = n === undefined ? r.pick([4, 12, 300]) : r.pick([1000000000, Math.max(2, n)]); return { weights: r.ints(n ?? r.int(0, 8), 1, top) } },
  worst: (n) => ({ weights: Array.from({ length: n }, (_, i) => 1 + ((i * 7919) % 1000003) * 900) }),
  approaches: [{ code: { js: `
function labelStones(weights) {
  const order = weights.map((_, i) => i);
  order.sort((a, b) => weights[a] - weights[b]);   //@ sort
  const labels = Array(weights.length).fill(0);
  let label = 0, last = 0;
  for (const i of order) {
    if (weights[i] > last) label++;              //@ next
    labels[i] = label;                           //@ write
    last = weights[i];
  }
  return labels;                                 //@ end
}
` } }],
}
