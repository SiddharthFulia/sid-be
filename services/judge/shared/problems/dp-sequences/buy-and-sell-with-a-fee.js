// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['greedy'],
  call: {
    name: 'gainAfterFees',
    takes: {
      prices: { type: 'int[]', label: 'Price of a coin on each day', min: 1, max: 50000, least: 1, upTo: 200000, most: 7 },
      fee: { type: 'int', label: 'Fee for each sale', min: 0, max: 50000, most: 50000 },
    },
    gives: 'long',
  },
  examples: [
    { in: { prices: [9, 4, 7, 6, 12, 5, 11], fee: 2 }, out: 10, why: 'Buy for 4 and sell for 12, then buy for 5 and sell for 11. That is 8 - 2 and 6 - 2. Selling for 7 on the way and buying again for 6 would win 1 and cost one more fee.' },
    { in: { prices: [10, 12, 14, 16], fee: 3 }, out: 3, why: 'No rise of a single day is worth the fee. The whole way from 10 to 16 is: 6 - 3.' },
    { in: { prices: [20, 23, 18, 22], fee: 5 }, out: 0, why: 'The largest rises are 3 and 4, and each sale costs 5. So it is best to buy nothing.' },
  ],
  hidden: [
    { name: 'One day', in: { prices: [7], fee: 0 }, breaks: 'Code that looks at a second day without asking whether there is one. Nothing can be sold here.' },
    { name: 'Only down', in: { prices: [9, 7, 4, 2], fee: 1 }, breaks: 'Taking the least bad trade. Every one loses here, and 0 is allowed.' },
    { name: 'Three small steps', in: { prices: [3, 5, 7, 9], fee: 3 }, breaks: 'Judging each day alone. A step of 2 is never worth 3, but the whole way up brings 6.', catches: ['Takes each step above the fee'] },
    { name: 'A small dip', in: { prices: [2, 8, 7, 13], fee: 3 }, breaks: 'Selling at every peak. The dip from 8 to 7 saves 1, and the second sale costs 3.', catches: ['Sells at every peak', 'Takes each step above the fee'] },
    { name: 'A deep dip', in: { prices: [2, 9, 3, 10], fee: 2 }, breaks: 'Keeping the coin from 2 to 10. The dip of 6 is worth a second fee of 2.', catches: ['Makes one trade only'] },
    { name: 'It rises on after the sale', in: { prices: [1, 6, 8], fee: 3 }, breaks: 'Paying a second fee for the same climb. Selling for 6 was worth it, but the coin for 1 can go for 8 just as well.', catches: ['Forgets that the fee is paid', 'Takes each step above the fee'] },
    { name: 'Just above the fee', in: { prices: [4, 10], fee: 5 }, breaks: 'Taking the fee when you buy and when you sell. One pair costs it once, so 1 is left.', catches: ['Pays the fee twice'] },
    { name: 'No fee at all', in: { prices: [1, 4, 2, 6, 5, 9], fee: 0 }, breaks: 'Waiting for the fee to be passed by a lot. With a fee of 0 every rise counts: 3 + 4 + 4.', catches: ['Makes one trade only'] },
    { name: 'The price stands still', in: { prices: [5, 5, 5, 5], fee: 0 }, breaks: 'Code that waits for a change of the price and never finds one.' },
    { name: 'The fee is larger than any rise', in: { prices: [1, 50000, 1, 50000], fee: 50000 }, breaks: 'Selling because the price has gone up a lot. Each rise brings 49,999, one less than the bank keeps.' },
    { name: 'Two thousand days', make: (r) => ({ prices: r.ints(2000, 1, 50000), fee: 9000 }), breaks: 'Small mistakes that need many rises and dips around the size of the fee.', catches: ['Sells at every peak', 'Forgets that the fee is paid', 'Pays the fee twice'] },
    { name: 'Largest size, by chance', make: 'random', size: 200000, breaks: 'Going back to every earlier day for each sale. That makes 20 billion pairs.', catches: ['last-trade'] },
    { name: 'Largest size, one slow climb', size: 200000, make: (r, n) => ({ prices: range(0, n).map((i) => 1 + Math.floor((i * 49999) / (n - 1))), fee: 49000 }), want: () => 999, breaks: 'Judging the rise of a day or a week. Only the whole climb over all 200,000 days is worth the fee.', catches: ['last-trade', 'Takes each step above the fee'] },
    { name: 'Largest gain of all', size: 200000, make: (r, n) => ({ prices: range(0, n).map((i) => (i % 2 ? 50000 : 1)), fee: 0 }), want: ({ prices }) => (prices.length >> 1) * 49999, breaks: 'Adding up in 32 bits. 100,000 trades bring 49,999 each, almost 5 billion.', catches: ['last-trade', 'Adds up in 32 bits'] },
  ],
  random: (r, n = null) => (n ? { prices: r.ints(n, 1, 50000), fee: r.int(0, 20000) } : { prices: r.ints(r.int(1, 7), 1, r.pick([6, 12, 20])), fee: r.int(0, 5) }),
  worst: (n) => ({ prices: range(0, n).map((i) => 1 + ((i * 7919) % 50000)), fee: 100 }),
  approaches: [{ code: { js: `
function gainAfterFees(prices, fee) {
  let without = 0, holding = -prices[0];               //@ begin
  for (let day = 1; day < prices.length; day++) {
    const sold = holding + prices[day] - fee;          //@ look
    const bought = without - prices[day];              //@ look
    if (sold > without) without = sold;                //@ sell
    if (bought > holding) holding = bought;            //@ buy
  }
  return without;                                      //@ end
}
` } }],
}
