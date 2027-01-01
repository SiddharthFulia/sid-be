// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['greedy', 'heaps'],
  call: {
    name: 'largestGain',
    takes: { prices: { type: 'int[]', label: 'Price of a sack on each day', min: 1, max: 1000000000, least: 2, upTo: 200000, most: 7 } },
    gives: 'long',
  },
  examples: [
    { in: { prices: [9, 1, 2, 8, 3, 5, 7] }, out: 14, why: 'Buy for 1, 2 and 3, sell for 8, 5 and 7. That is 20 minus 6. With never more than one sack in the barn only 11 is possible.' },
    { in: { prices: [10, 20, 60] }, out: 50, why: 'Buy for 10 and sell for 60. Buying for 20 as well is no help, because the cart takes only one sack to the market on the last day.' },
    { in: { prices: [70, 40, 20] }, out: 0, why: 'The price only falls. Whatever he buys has to be sold for less, so the cart stays at home.' },
  ],
  hidden: [
    { name: 'Two days, price falls', in: { prices: [9, 4] }, breaks: 'Taking the dearest day for selling and the cheapest for buying, whatever their order. You cannot sell before you buy.', catches: ['Ignores the order of the days'] },
    { name: 'Two days, price rises', in: { prices: [4, 9] }, breaks: 'A loop that ends one day early. The only trade is on the last day.' },
    { name: 'Always the same price', in: { prices: [5, 5, 5, 5, 5] }, breaks: 'Code that leaves a sack over on an odd number of days. No trade brings anything here.' },
    { name: 'A better day to sell', in: { prices: [2, 3, 7] }, breaks: 'Sticking to the first sale. Selling for 3 brings 1, and then no cheap sack is left for the 7.', catches: ['Never takes a sale back'] },
    { name: 'Two cheap days, two dear days', in: { prices: [1, 2, 8, 9] }, breaks: 'Never having more than one sack. Buy on both cheap days and sell on both dear ones, 14 and not 8.', catches: ['Never has more than one sack'] },
    { name: 'One very dear day', in: { prices: [3, 1, 2, 50] }, breaks: 'Selling everything on the best day. Only one sack can be sold for 50, the one that cost 1.', catches: ['Sells all sacks in one day'] },
    { name: 'Dear days first', in: { prices: [9, 8, 7, 1, 2, 3] }, breaks: 'Pairing cheap and dear days without a look at the dates. After the three dear days only 2 can still be gained.', catches: ['Ignores the order of the days'] },
    { name: 'A gain beyond 32 bits', in: { prices: [1, 1, 1, 1000000000, 1000000000, 1000000000] }, breaks: 'Adding up in 32 bits. Three sacks bring 2,999,999,997, and an `int` ends at 2,147,483,647.', catches: ['Adds up in 32 bits'] },
    { name: 'Three thousand days', make: (r) => ({ prices: r.ints(3000, 1, 1000) }), breaks: 'Small mistakes with equal prices. Each price comes about three times here.', catches: ['Never has more than one sack', 'Never takes a sale back'] },
    { name: 'Largest size, by chance', make: 'random', size: 200000, breaks: 'Searching the whole list for the cheapest day, again and again. That needs a heap.', catches: ['days-and-sacks'] },
    { name: 'Largest size, dearer every day', make: () => ({ prices: range(1, 200001) }), want: () => 10000000000, breaks: 'A table for each number of sacks. In the best plan 100,000 are in the barn at once, and the gain is 100,000 times 100,000.', catches: ['days-and-sacks'] },
    { name: 'Largest gain of all', make: () => ({ prices: range(0, 200000).map((i) => (i < 100000 ? 1 : 1000000000)) }), want: () => 99999999900000, breaks: 'Any sum in 32 bits. Here 100,000 sacks bring 999,999,999 each.', catches: ['days-and-sacks', 'Adds up in 32 bits'] },
  ],
  random: (r, n = null) => ({ prices: n ? r.ints(n, 1, 1000000000) : r.ints(r.int(2, 7), 1, r.pick([4, 9, 30])) }),
  worst: (n) => ({ prices: range(0, n).map((i) => 1 + ((i * 7919) % n)) }),
  approaches: [{ code: { js: `
function largestGain(prices) {
  const slips = [];                                    //@ begin
  let gain = 0;                                        //@ begin

  function push(value) {
    let i = slips.length;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (slips[up] <= value) break;
      slips[i] = slips[up];
      i = up;
    }
    slips[i] = value;
  }

  function pop() {
    const top = slips[0], value = slips.pop();
    const size = slips.length;
    let i = 0;
    while (2 * i + 1 < size) {
      let child = 2 * i + 1;
      if (child + 1 < size && slips[child + 1] < slips[child]) child++;
      if (slips[child] >= value) break;
      slips[i] = slips[child];
      i = child;
    }
    if (size > 0) slips[i] = value;
    return top;
  }

  for (const price of prices) {
    push(price);                                       //@ push
    push(price);                                       //@ push
    gain += price - pop();                             //@ drop
  }
  return gain;                                         //@ end
}
` } }],
}
