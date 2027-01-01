// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'largestGain',
    takes: { price: { type: 'int[]', label: 'Price on each day', min: 0, max: 1000, least: 1, upTo: 5000, most: 7 } },
    gives: 'int',
  },
  examples: [
    { in: { price: [1, 5, 8, 2, 7, 6] }, out: 9, why: 'Buy for 1 and sell for 5, one day early. Then the cellar is ready when the price is 2, and that barrel is sold for 7: 4 + 5 = 9.' },
    { in: { price: [3, 6, 4, 9] }, out: 6, why: 'Keep the barrel from 3 to 9. Selling at 6 and buying again at 4 would make 3 + 5 = 8, but the 4 comes on the day of airing.' },
    { in: { price: [9, 6, 4] }, out: 0, why: 'The price only falls, so it is best to buy nothing.' },
  ],
  cases: [
    { name: 'One day', in: { price: [5] } },
    { name: 'Two days, one rise', in: { price: [2, 7] } },
    { name: 'The price never changes', in: { price: [4, 4, 4, 4] } },
    { name: 'Rising all the time', in: { price: [1, 2, 4, 7, 9] } },
    { name: 'The pause costs nothing', in: { price: [1, 6, 6, 2, 8] } },
    { name: 'The best is over before the end', in: { price: [2, 9, 5, 1, 0] } },
    { name: 'Up and down every day', in: { price: [1, 9, 1, 9, 1, 9] } },
    { name: 'One large trade beats two small ones', in: { price: [1, 4, 2, 9, 3] } },
    { name: 'Buying a day later is better', in: { price: [4, 9, 2, 3, 8] } },
  ],
  large: [500, 5000],
  random: (r, n = r.int(1, 7)) => ({ price: r.ints(n, 0, n > 7 ? 1000 : r.pick([5, 9])) }),
  worst: (n) => ({ price: range(0, n).map((d) => Math.floor((d * 1000) / n)) }),
  approaches: [{ code: { js: `
function largestGain(price) {
  let full = -price[0], sold = 0, ready = 0;         //@ begin
  for (let d = 1; d < price.length; d++) {
    const before = full, justSold = sold;
    full = Math.max(full, ready - price[d]);         //@ full
    sold = before + price[d];                        //@ sold
    ready = Math.max(ready, justSold);               //@ ready
  }
  return Math.max(sold, ready);                      //@ end
}
` } }],
}
