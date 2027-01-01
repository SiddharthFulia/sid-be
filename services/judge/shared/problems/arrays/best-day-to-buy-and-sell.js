// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['dp-sequences', 'greedy'],
  call: {
    name: 'bestGain',
    takes: { prices: { type: 'int[]', label: 'Price per day', min: 0, max: 10000, least: 1, upTo: 100000, most: 10 } },
    gives: 'int',
  },
  examples: [
    { in: { prices: [7, 4, 6, 9, 5, 2, 6, 3] }, out: 5, why: 'Buy for 4 on day 1, sell for 9 on day 3. The lowest price of all, 2, comes after the 9, and from there the price only gets back to 6.' },
    { in: { prices: [8, 6, 5, 1] }, out: 0, why: 'The price only falls. Every trade would lose, so you leave it.' },
    { in: { prices: [3, 3, 10] }, out: 7, why: 'Buy on day 0 or day 1, both cost 3, and sell on the last day.' },
  ],
  cases: [
    { name: 'One day', in: { prices: [5] } },
    { name: 'Two days, rising', in: { prices: [1, 6] } },
    { name: 'Two days, falling', in: { prices: [6, 1] } },
    { name: 'All the same', in: { prices: [4, 4, 4, 4] } },
    { name: 'Rising every day', in: { prices: [1, 3, 4, 8] } },
    { name: 'The lowest price comes last', in: { prices: [5, 9, 6, 1] } },
    { name: 'Two chances, the later is better', in: { prices: [5, 8, 2, 6, 4] } },
    { name: 'From nothing to the top', in: { prices: [0, 10000] } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 9)) => ({ prices: r.ints(n, n > 9 ? 0 : 1, n > 9 ? 10000 : 12) }),
  worst: (n) => ({ prices: Array.from({ length: n }, (_, i) => Math.floor(((n - i) * 10000) / n)) }),
  approaches: [{ code: { js: `
function bestGain(prices) {
  let lowest = prices[0];                       //@ begin
  let best = 0;                                 //@ begin
  for (let day = 1; day < prices.length; day++) {
    const price = prices[day];
    if (price < lowest) {
      lowest = price;                           //@ lower
    } else {
      best = Math.max(best, price - lowest);    //@ sell
    }
  }
  return best;                                  //@ end
}
` } }],
}
