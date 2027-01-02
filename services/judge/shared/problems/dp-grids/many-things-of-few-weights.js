// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const LIGHT = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].flatMap((g) => Array(Math.round(20 / g)).fill(g))
export default {
  level: 'very hard',
  sections: ['dp-advanced'],
  call: {
    name: 'bestHaul',
    takes: {
      coins: { type: 'int[][]', label: 'Coins [grams, euros]', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 7, width: 2 },
      limit: { type: 'int', label: 'Grams the net carries', min: 0, max: 50000, most: 9 },
    },
    gives: 'long',
    valid: ({ coins }) => (coins.some((c) => c[0] > 50000) ? 'A coin weighs 1 to 50,000 grams.' : new Set(coins.map((c) => c[0])).size > 10 ? 'At most ten different weights, please.' : undefined),
  },
  examples: [
    { in: { coins: [[3, 14], [1, 7], [3, 20], [1, 9], [1, 2], [1, 1]], limit: 7 }, out: 43, why: 'Both heavy coins and the best light one: 20 + 14 + 9. All four light coins with the better heavy one also weigh 7 grams, but bring only 39.' },
    { in: { coins: [[4, 30], [6, 50], [4, 25]], limit: 9 }, out: 55, why: 'The two coins of 4 grams together are worth more than the one of 6 grams. One gram of the net stays unused.' },
    { in: { coins: [[5, 80], [8, 95]], limit: 4 }, out: 0, why: 'Every coin is too heavy for this net.' },
  ],
  hidden: [
    { name: 'No room', in: { coins: [[3, 40]], limit: 0 }, breaks: 'Taking the best coin without a look at the net. It carries nothing at all.' },
    { name: 'A gram that stays unused', in: { coins: [[4, 21], [4, 17]], limit: 7 }, breaks: 'Asking for a net that is exactly full. With coins of 4 grams there are always 3 grams left.', catches: ['Wants a full net'] },
    { name: 'The best coin comes last', in: { coins: [[2, 3], [2, 5], [2, 8]], limit: 4 }, breaks: 'Taking the coins of one weight in the order in which they lie in the chest. The two best ones are the last two.', catches: ['Takes coins of a weight as they come'] },
    { name: 'One of each', in: { coins: [[2, 11], [3, 10]], limit: 8 }, breaks: 'Filling in a coin that is in the net already. This happens when a place reads from a table that is new in parts.', catches: ['Reads from the table it writes to'] },
    { name: 'The same weight, other prices', in: { coins: [[3, 30], [3, 2], [3, 1], [4, 24], [4, 23]], limit: 9 }, breaks: 'Treating coins of one weight as copies of the best one. Three of 3 grams bring 33 euros, not 90.', catches: ['Treats coins of one weight as equal'] },
    { name: 'A step in the old table', in: { coins: [[5, 40], [1, 9], [1, 8], [1, 7], [1, 6], [1, 5]], limit: 5 }, breaks: 'Moving the split only as long as each single step is better. In between it gets worse, because the earlier coins weigh 5 grams.', catches: ['Moves the split while each step is better'] },
    { name: 'The price for each gram misleads', in: { coins: [[1, 12], [5, 50], [5, 48]], limit: 10 }, breaks: 'Taking the coins with the most euros for each gram first. The small one then keeps the second large one out.', catches: ['Most euros for each gram first'] },
    { name: 'Three very dear coins', in: { coins: [[1, 1000000000], [1, 999999999], [2, 1000000000]], limit: 4 }, breaks: 'Adding up in 32 bits. Three coins are worth almost three billion euros.', catches: ['Adds up in 32 bits'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'One loop over the whole table for each coin, or all splits for each place. Both take billions of steps.', catches: ['coin-by-coin', 'weight-by-weight', 'Takes coins of a weight as they come'] },
    { name: 'Largest size, dear light coins', size: 100000, make: (r, n) => ({ coins: upTo(n).map((i) => { const g = LIGHT[i % LIGHT.length]; return [g, 900000000 + 11 - g - Math.floor(i / LIGHT.length)] }), limit: n >> 1 }), breaks: 'Totals that bend so little that the best split is hard to see. Every number of coins of a weight is worth a try here.', catches: ['coin-by-coin', 'weight-by-weight', 'Adds up in 32 bits'] },
    { name: 'Largest size, all weigh the same', size: 100000, make: (r, n) => ({ coins: r.list(n, () => [6, r.int(1, 1000000000)]), limit: n >> 1 }), want: ({ coins, limit }) => coins.map((c) => c[1]).sort((a, b) => b - a).slice(0, Math.floor(limit / 6)).reduce((a, b) => a + b, 0), breaks: 'A loop over the table for each of 100,000 coins. Sorting them once is enough here.', catches: ['coin-by-coin', 'weight-by-weight: python', 'Takes coins of a weight as they come'], near: ['weight-by-weight: js, java, cpp'] },
    { name: 'Largest size, heavy coins', size: 100000, make: (r, n) => ({ coins: r.list(n, () => [Math.max(1, Math.floor((n * r.int(991, 1000)) / 40000)), r.int(1, 1000000000)]), limit: n >> 1 }), breaks: 'Working through all coins although only about twenty fit into the net. Of each weight hardly any coin counts.', catches: ['coin-by-coin', 'Most euros for each gram first'] },
    { name: 'Largest size, almost all too heavy', size: 100000, make: (r, n) => ({ coins: upTo(n).map((i) => (i === n - 1 ? [n >> 1, 1] : [Math.max(1, (n >> 1) - (i % 9)), 1 + (i % 9)])), limit: n >> 1 }), want: ({ coins, limit }) => (limit > 20 ? 9 : undefined), breaks: 'A table that is one place too short. A single coin fits, and the net is full or has up to 8 grams left.' },
  ],
  random(r, n) {
    if (n) return { coins: r.list(n, () => [r.pick(LIGHT), r.int(1, 1000000000)]), limit: Math.min(50000, n >> 1) }
    const weights = r.pick([[1, 3], [2, 3], [1, 2, 5], [1, 4], [2], [3, 4]])
    return { coins: r.list(r.int(1, 7), () => { const g = r.pick(weights); return [g, g * r.int(2, 9) + r.int(0, 9)] }), limit: r.int(0, 9) }
  },
  approaches: [{ code: { js: `
function bestHaul(coins, limit) {
  const groups = new Map();
  for (const [grams, euros] of coins) {
    if (!groups.has(grams)) groups.set(grams, []);
    groups.get(grams).push(euros);
  }
  const best = new Array(limit + 1).fill(0);               //@ begin
  let old = [], total = [], start = 0, grams = 1;

  function fill(lo, hi, left, right) {
    const mid = (lo + hi) >> 1;                            //@ middle
    let most = -1, cut = left;
    for (let j = left; j <= mid && j <= right; j++) {
      const worth = old[j] + total[mid - j];
      if (worth > most) {
        most = worth;
        cut = j;
      }
    }
    best[start + mid * grams] = most;                      //@ store
    if (lo < mid) fill(lo, mid - 1, left, cut);            //@ before
    if (mid < hi) fill(mid + 1, hi, cut, right);           //@ behind
  }

  for (grams of [...groups.keys()].sort((a, b) => b - a)) {
    if (grams > limit) continue;
    const size = Math.floor(limit / grams) + 1;
    const sorted = groups.get(grams).sort((a, b) => b - a);
    total = [0];
    for (let k = 0; k < sorted.length && k + 1 < size; k++) {
      total.push(total[k] + sorted[k]);                    //@ arch
    }
    while (total.length < size) total.push(total[total.length - 1]);
    for (start = 0; start < grams; start++) {
      old = [];                                            //@ class
      for (let room = start; room <= limit; room += grams) old.push(best[room]);
      fill(0, old.length - 1, 0, old.length - 1);
    }
  }
  return best[limit];                                      //@ end
}
` } }],
}
