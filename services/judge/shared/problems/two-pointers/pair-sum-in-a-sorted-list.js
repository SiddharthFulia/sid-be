// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const span = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  call: {
    name: 'spendExactly',
    takes: {
      prices: { type: 'int[]', label: 'Prices in order', min: 0, max: 1000000, least: 2, upTo: 100000, most: 8 },
      target: { type: 'int', label: 'Target', min: 0, max: 2000000 },
    },
    gives: 'int[]',
    valid: ({ prices }) => (prices.some((x, i) => i && x < prices[i - 1]) ? 'Prices: write them in rising order.' : undefined),
  },
  examples: [
    { in: { prices: [2, 3, 8, 11, 15, 17, 20], target: 25 }, out: [2, 5], why: 'The prices at the places 2 and 5 are 8 and 17, and 8 + 17 = 25.' },
    { in: { prices: [2, 7, 9], target: 14 }, out: [], why: 'Two things for 7 each would do, but there is only one. The possible sums are 9, 11 and 16.' },
    { in: { prices: [4, 6, 6, 30], target: 12 }, out: [1, 2], why: 'The price 6 stands there twice, so both may be bought.' },
  ],
  cases: [
    { name: 'Two prices that fit', in: { prices: [5, 9], target: 14 } },
    { name: 'Two prices that do not fit', in: { prices: [5, 9], target: 10 } },
    { name: 'All the same', in: { prices: [3, 3, 3, 3], target: 6 } },
    { name: 'Neighbours beside the middle', in: { prices: [1, 20, 21, 45, 60, 90], target: 41 } },
    { name: 'Only the cheap ones fit', in: { prices: [1, 2, 3, 50, 60, 70], target: 4 } },
    { name: 'The first and the last', in: { prices: [1, 10, 100, 1000], target: 1001 } },
    { name: 'Half of the target, once', in: { prices: [1, 4, 50, 97], target: 100 } },
    { name: 'Nothing is free', in: { prices: [1, 2, 3], target: 0 } },
    { name: 'Largest prices', in: { prices: [0, 999999, 1000000, 1000000], target: 2000000 } },
  ],
  large: [1000, 100000],
  same: (got, want, { prices, target }) => (want.length ? got.length === 2 && got[0] !== got[1] && prices[got[0]] + prices[got[1]] === target : got.length === 0),
  random(r, n = r.int(2, 8)) {
    const prices = r.ints(n, 0, n > 8 ? 1000000 : 30).sort((a, b) => a - b)
    return { prices, target: r.chance(0.6) ? prices[r.int(0, Math.floor(n / 2) - 1)] + prices[r.int(Math.floor(n / 2), n - 1)] : r.chance(0.5) ? 2 * r.pick(prices) : r.int(0, 60) }
  },
  worst: (n) => ({ prices: span(0, n).map((i) => 2 * i), target: 2 * n - 1 }),
  approaches: [{ code: { js: `
function spendExactly(prices, target) {
  let lo = 0, hi = prices.length - 1;       //@ start
  while (lo < hi) {
    const sum = prices[lo] + prices[hi];
    if (sum === target) return [lo, hi];    //@ found
    if (sum < target) lo++;                 //@ small
    else hi--;                              //@ large
  }
  return [];                                //@ none
}
` } }],
}
