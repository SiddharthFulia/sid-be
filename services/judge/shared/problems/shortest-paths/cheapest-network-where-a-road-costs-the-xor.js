// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const MOST = 1073741823
const inARow = (n) => range(0, 30).reduce((sum, bit) => sum + 2 ** bit * Math.floor((n - 1 + 2 ** bit) / 2 ** (bit + 1)), 0)
export default {
  level: 'very hard',
  sections: ['bits', 'search-trees'],
  call: {
    name: 'cheapestCables',
    takes: { addresses: { type: 'int[]', label: 'Addresses', min: 0, max: MOST, least: 1, upTo: 80000, most: 8 } },
    gives: 'long',
  },
  examples: [
    { in: { addresses: [21, 1, 15, 16, 29, 13, 28] }, out: 44, why: 'Six cables connect the seven lamps: 28-29 for 1, 13-15 for 2, 16-21 for 5, 21-29 for 8, 1-13 for 12 and 13-29 for 16.' },
    { in: { addresses: [6, 25, 6, 9] }, out: 31, why: 'The two lamps with 6 are joined for 0. Then 6-9 costs 15 and 9-25 costs 16.' },
    { in: { addresses: [40] }, out: 0, why: 'A single lamp needs no cable.' },
  ],
  hidden: [
    { name: 'Two far apart', in: { addresses: [1073741823, 0] }, breaks: 'Leaving out the highest digit. All 30 digits differ, so the cable costs 1,073,741,823.' },
    { name: 'All the same', in: { addresses: [6, 6, 6, 6, 6] }, breaks: 'Going on for ever where no digit differs. Every cable costs 0.' },
    { name: 'Twins at both ends', in: { addresses: [19, 4, 19, 4, 19] }, breaks: 'Throwing equal lamps away is fine, but joining 4 and 19 more than once is not. The price is 23.' },
    { name: 'Neighbours that differ in everything', in: { addresses: [7, 8, 0, 15] }, breaks: 'Joining the lamps in the order of their addresses. 7 and 8 stand side by side and cost 15, 0 and 8 cost only 8.', catches: ['Joins neighbours in the sorted list'] },
    { name: 'The ones are closer', in: { addresses: [0, 6, 11, 14] }, breaks: 'Following the digit 0 in both groups and never looking at the 1. 0 and 11 cost 11, 6 and 14 cost 8.', catches: ['Goes down only where both have a 0', 'Looks for a partner for the first lamp only'] },
    { name: 'The ones are closer again', in: { addresses: [32, 21, 5, 53, 38] }, breaks: 'Stopping at the first pair of blocks that fits. 5 and 32 agree in the second digit, but 21 and 53 agree in all others.', catches: ['Goes down only where both have a 0', 'Looks for a partner for the first lamp only'] },
    { name: 'No equal digit at all', in: { addresses: [1, 0, 14, 15] }, breaks: 'Finding nothing where one group has only 0 and the other only 1. The search has to go on with both groups as they are.' },
    { name: 'Two pairs', in: { addresses: [3, 2, 24, 25] }, breaks: 'Giving each lamp its cheapest partner. 2-3 and 24-25 cost 1 each, and nothing joins the pairs.', catches: ['Joins each lamp to its cheapest partner only'] },
    { name: 'The order of the list', in: { addresses: [0, 15, 8, 12, 14] }, breaks: 'Hanging each new lamp on one that is there already. 15 pays 15 to get to 0, although 14 would cost only 1 later.', catches: ['Hangs each new lamp on an earlier one'] },
    { name: 'Two hundred lamps', size: 200, make: (r, n) => ({ addresses: r.ints(n, 0, 4095) }), breaks: 'Being right only for a few digits and a few lamps.' },
    { name: 'Largest size, by chance', size: 80000, make: 'random', breaks: 'Letting one lamp after the other join. Each time all others are looked at, 3 billion times in all.', catches: ['next-lamp'] },
    { name: 'Largest size, no gap', size: 80000, make: (r, n) => ({ addresses: r.shuffle(range(0, n)) }), want: ({ addresses }) => inARow(addresses.length), breaks: 'A search for the closest pair that compares all with all. Here every block is full.', catches: ['next-lamp'] },
    { name: 'Largest size, the same twice', size: 80000, make: (r, n) => { const half = [...new Set(r.ints(n >> 1, 0, 536870911))]; return { addresses: r.shuffle([...half, ...half.map((x) => x + 536870912)]) } }, breaks: 'Going down with one lamp at a time. Each lamp has a twin that differs in the highest digit only, so no block drops out early.', catches: ['next-lamp'] },
  ],
  random(r, n) {
    if (n) return { addresses: [0, MOST, ...r.ints(n - 2, 0, MOST)] }
    return { addresses: r.ints(r.int(1, 8), 0, r.pick([7, 31, 31, 63])) }
  },
  worst: (n) => ({ addresses: range(0, n).map((i) => (i * 654435761) % 1073741824) }),
  approaches: [{ code: { js: `
function cheapestCables(addresses) {
  const a = [...addresses].sort((x, y) => x - y);    //@ sort

  // Where the lamps with a 1 begin, from l up to r
  function firstOne(l, r, bit) {
    while (l < r) {
      const mid = (l + r) >> 1;
      if ((a[mid] >> bit) & 1) r = mid;
      else l = mid + 1;
    }
    return l;
  }

  // The cheapest cable from the places l to m - 1 to the places p to r - 1
  function closest(l, m, p, r, bit) {
    if (bit < 0 || (m - l === 1 && r - p === 1)) {
      return a[l] ^ a[p];                            //@ pair
    }
    const s = firstOne(l, m, bit), t = firstOne(p, r, bit);
    let best = Infinity;
    if (l < s && p < t) best = closest(l, s, p, t, bit - 1);
    if (s < m && t < r) best = Math.min(best, closest(s, m, t, r, bit - 1));
    return best < Infinity ? best : closest(l, m, p, r, bit - 1);
  }

  function connect(l, r, bit) {
    if (r - l < 2 || bit < 0) return 0;
    const m = firstOne(l, r, bit);                   //@ half
    let total = 0;
    if (l < m && m < r) {
      total = closest(l, m, m, r, bit - 1);          //@ across
    }
    return total + connect(l, m, bit - 1) + connect(m, r, bit - 1);
  }

  return connect(0, a.length, 29);                   //@ end
}
` } }],
}
