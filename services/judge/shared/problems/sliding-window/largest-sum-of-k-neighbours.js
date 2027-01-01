// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['arrays'],
  call: {
    name: 'bestDays',
    takes: {
      profit: { type: 'int[]', label: 'Profit per day', min: -10000, max: 10000, least: 1, upTo: 100000, most: 10 },
      k: { type: 'int', label: 'Days k', min: 1, max: 100000, most: 10 },
    },
    gives: 'int',
    valid: ({ profit, k }) => (k > profit.length ? `Days k: there are only ${profit.length} days, so k can be ${profit.length} at most.` : undefined),
  },
  examples: [
    { in: { profit: [3, -2, 7, 4, -1, 6, 2], k: 3 }, out: 10, why: 'The days 2 to 4 bring 7 + 4 + (-1) = 10. The three best days, 7, 6 and 4, would make 17, but they are not neighbours.' },
    { in: { profit: [-4, -1, -6], k: 2 }, out: -5, why: 'Every choice is a loss, and -5 is the smallest one. Renting for a single day is not possible.' },
    { in: { profit: [1, 2, 9, 8], k: 2 }, out: 17, why: 'The best days are the last ones.' },
  ],
  cases: [
    { name: 'One day', in: { profit: [6], k: 1 } },
    { name: 'All days', in: { profit: [2, -5, 4], k: 3 } },
    { name: 'k is 1', in: { profit: [3, 9, 5], k: 1 } },
    { name: 'The best days come first', in: { profit: [9, 9, 1, 1, 8], k: 2 } },
    { name: 'The best days come last', in: { profit: [0, 3, 1, 7, 9], k: 2 } },
    { name: 'Only losses', in: { profit: [-3, -8, -2, -9], k: 1 } },
    { name: 'The same every day', in: { profit: [5, 5, 5, 5], k: 2 } },
    { name: 'A high day that leaves', in: { profit: [20, 0, 0, 7, 8, 9], k: 3 } },
    { name: 'Largest and smallest values', in: { profit: [-10000, 10000, 10000, -10000], k: 2 } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 10)) => ({ profit: n > 10 ? r.ints(n, -10000, 10000) : r.ints(n, r.pick([-9, -20, 0]), r.pick([-1, 9, 30]) + 1), k: n > 10 ? n >> 3 : r.int(1, n) }),
  worst: (n) => ({ profit: Array.from({ length: n }, (_, i) => ((i * 7919) % 20001) - 10000), k: Math.max(1, n >> 1) }),
  approaches: [{ code: { js: `
function bestDays(profit, k) {
  let sum = 0;                                //@ first
  for (let i = 0; i < k; i++) sum += profit[i];   //@ first
  let best = sum;                             //@ first
  for (let i = k; i < profit.length; i++) {
    sum += profit[i] - profit[i - k];         //@ push
    best = Math.max(best, sum);               //@ best
  }
  return best;                                //@ end
}
` } }],
}
