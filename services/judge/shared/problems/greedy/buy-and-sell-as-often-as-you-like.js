// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['dp-sequences'],
  call: {
    name: 'gainOfAllTrades',
    takes: { prices: { type: 'int[]', label: 'Price per day', min: 0, max: 10000, least: 1, upTo: 100000, most: 8 } },
    gives: 'int',
  },
  examples: [
    { in: { prices: [4, 2, 5, 3, 6, 8] }, out: 8, why: 'Buy for 2 and sell for 5, that brings 3. Buy for 3 and sell for 8, that brings 5.' },
    { in: { prices: [6, 6, 5, 2] }, out: 0, why: 'The price never rises, so every trade would lose or bring nothing.' },
    { in: { prices: [3, 7, 7, 4, 9] }, out: 9, why: 'From 3 to 7 and from 4 to 9. Selling on day 1 or on day 2 makes no difference.' },
  ],
  cases: [
    { name: 'One day', in: { prices: [5] } },
    { name: 'Rising every day', in: { prices: [1, 2, 6, 7] } },
    { name: 'Falling every day', in: { prices: [9, 6, 3] } },
    { name: 'Always the same price', in: { prices: [4, 4, 4] } },
    { name: 'Up and down in turn', in: { prices: [1, 5, 1, 5, 1, 5] } },
    { name: 'A small dip in a long rise', in: { prices: [2, 9, 8, 15] } },
    { name: 'The rise begins on an odd day', in: { prices: [7, 1, 4, 2, 6] } },
    { name: 'The highest price comes first', in: { prices: [10, 1, 3, 2, 3] } },
    { name: 'From nothing to the top, twice', in: { prices: [0, 10000, 0, 10000] } },
  ],
  large: [1000, 100000],
  random: (r, n = null) => ({ prices: r.ints(n ?? r.int(1, 8), n ? 0 : 1, n ? 10000 : 12) }),
  worst: (n) => ({ prices: range(0, n).map((i) => (i % 2 ? 9000 + (i % 1000) : i % 900)) }),
  approaches: [{ code: { js: `
function gainOfAllTrades(prices) {
  let gain = 0;                                   //@ begin
  for (let day = 1; day < prices.length; day++) {
    if (prices[day] > prices[day - 1]) {          //@ compare
      gain += prices[day] - prices[day - 1];      //@ take
    }
  }
  return gain;                                    //@ end
}
` } }],
}
