// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['binary-search'],
  call: {
    name: 'markLots',
    takes: { prices: { type: 'int[]', label: 'Prices in the order of the sale', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 8 } },
    gives: 'string',
  },
  examples: [
    { in: { prices: [30, 70, 40, 50, 90, 20, 60] }, out: 'ANAASNS', why: 'You can buy four lots at most: 30, 40, 50 and then 90 or 60. The first three are in both ways, 90 and 60 in one each, 70 and 20 in none.' },
    { in: { prices: [40, 40, 60] }, out: 'SSA', why: 'Two lots at most, because 40 is not more than 40. You can take either of the two, but 60 always comes second.' },
    { in: { prices: [80, 50, 20] }, out: 'SSS', why: 'The prices only fall, so you can buy one lot. Each of the three will do.' },
  ],
  hidden: [
    { name: 'A single lot', in: { prices: [7] }, breaks: 'Code that looks at the lot before or after without asking whether there is one. The only way is to buy this lot.' },
    { name: 'Dearer every time', in: { prices: [1, 2, 3, 4, 5] }, breaks: 'Losing the first or the last lot on the way back. All five belong to the only way.' },
    { name: 'Always the same price', in: { prices: [5, 5, 5, 5] }, breaks: 'Searching for the first larger price and not for the first that is at least as large. You can buy just one of these.', catches: ['Lets the price stay the same'] },
    { name: 'A dead end with the same rank', in: { prices: [10, 60, 20, 30, 40] }, breaks: 'Counting 60 as a rival of 20. Both can be second, but nothing follows after 60, so 20 is in every way.', catches: ['Counts dead ends as rivals', 'Forgets to look for dead ends'] },
    { name: 'Two ways without a common lot', in: { prices: [50, 60, 10, 20] }, breaks: 'Finding one way and calling its lots the ones you need. Here 50, 60 and 10, 20 are equally good.', catches: ['Marks the first way it finds'] },
    { name: 'The same price before and after', in: { prices: [20, 10, 20, 30] }, breaks: 'Going by the price and not by the place. The first 20 is in no way, the second one is in the only way.', catches: ['Counts dead ends as rivals', 'Lets the price stay the same'] },
    { name: 'Lowest and highest price', in: { prices: [1, 1000000000, 1, 999999999, 1000000000] }, breaks: 'A border such as 999,999,999 for “no lot yet”. Here real prices lie at both ends of the range.', catches: ['Marks the first way it finds'] },
    { name: 'Pairs around a single lot', make: () => ({ prices: [...range(0, 1100).flatMap((k) => [2 * k + 2, 2 * k + 1]), 2201, ...range(0, 1100).flatMap((k) => [2 * k + 2203, 2 * k + 2202])] }), want: () => `${'S'.repeat(2200)}A${'S'.repeat(2200)}`, breaks: 'Counting the ways. There are 2 multiplied by itself 2,200 times, which even a floating-point number calls infinite.', catches: ['every-way', 'Counts the ways as numbers'] },
    { name: 'One sure lot, then pairs', make: () => ({ prices: [1, ...range(0, 1100).flatMap((k) => [2 * k + 3, 2 * k + 2])] }), want: () => `A${'S'.repeat(2200)}`, breaks: 'Ways up to a lot times ways from it on. Both the product and the number of all ways overflow, and then they seem to be equal.', catches: ['every-way', 'Counts the ways as numbers'] },
    { name: 'Largest size, by chance', make: 'random', size: 100000, breaks: 'Counting every lot of a rank. Most lots are dead ends here, and the longest ways have only some 600 of the 100,000.', catches: ['every-way', 'Counts dead ends as rivals', 'Forgets to look for dead ends'] },
    { name: 'Largest size, long ways', make: 'worst', size: 100000, breaks: 'Following each way on its own. About half of the lots are S, and the ways double with every four lots.', catches: ['every-way'] },
    { name: 'Largest size, prices fall', make: () => ({ prices: range(0, 100000).map((i) => 100000 - i) }), want: () => 'S'.repeat(100000), breaks: 'A way back that stops after the first useful lot. Here all 100,000 have rank 1 and each can be the only one you buy.', catches: ['every-way'] },
  ],
  random: (r, n = null) => ({ prices: n ? r.ints(n, 1, 1000000000) : r.ints(r.int(1, 8), 1, r.pick([3, 6, 9])) }),
  worst: (n) => ({ prices: range(0, n).map((i) => 10 * Math.floor(i / 4) + [1, 25, 4, 3][i % 4]) }),
  approaches: [{ code: { js: `
function markLots(prices) {
  const tails = [], ranks = [];
  for (const price of prices) {
    let low = 0, high = tails.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (tails[mid] < price) low = mid + 1;           //@ search
      else high = mid;                                 //@ search
    }
    tails[low] = price;
    ranks.push(low);                                   //@ rank
  }

  const longest = tails.length;
  const highest = new Array(longest).fill(0), count = new Array(longest).fill(0);
  const letters = new Array(prices.length).fill('N');
  for (let i = prices.length - 1; i >= 0; i--) {
    const k = ranks[i];
    if (k === longest - 1 || prices[i] < highest[k + 1]) {  //@ check
      highest[k] = prices[i];                          //@ useful
      count[k]++;                                      //@ useful
      letters[i] = 'S';                                //@ useful
    }
  }
  for (let i = 0; i < prices.length; i++) {
    if (letters[i] === 'S' && count[ranks[i]] === 1) letters[i] = 'A';  //@ letter
  }
  return letters.join('');
}
` } }],
}
