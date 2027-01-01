// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['range-queries', 'offline-methods'],
  call: {
    name: 'cheaperLater',
    takes: { prices: { type: 'int[]', label: 'Prices, day by day', min: -1000000000, max: 1000000000, least: 0, upTo: 100000, most: 8 } },
    gives: 'int[]',
  },
  examples: [
    { in: { prices: [6, 2, 8, 2, 5, 3] }, out: [4, 0, 3, 0, 1, 0], why: 'After the 6 come 2, 2, 5 and 3, that is four. After the first 2 there is another 2, but nothing smaller.' },
    { in: { prices: [-1, -4, 0, -4] }, out: [2, 0, 1, 0], why: '-4 is less than -1, and it comes twice. The 0 has only the last -4 behind it.' },
    { in: { prices: [3, 7, 10, 7] }, out: [0, 0, 1, 0], why: 'After the first 7 comes another 7, which is not smaller. Only the 10 is followed by something smaller.' },
  ],
  cases: [
    { name: 'No days', in: { prices: [] } },
    { name: 'One day', in: { prices: [12] } },
    { name: 'Cheaper every day', in: { prices: [9, 7, 5, 4, 1] } },
    { name: 'Dearer every day', in: { prices: [1, 4, 5, 7, 9] } },
    { name: 'Always the same price', in: { prices: [5, 5, 5, 5] } },
    { name: 'A dearer day in between', in: { prices: [5, 1, 9, 2, 8, 3] } },
    { name: 'All smaller ones in the right half', in: { prices: [6, 7, 8, 9, 1, 2, 3, 4] } },
    { name: 'Smallest and largest prices', in: { prices: [1000000000, -1000000000, 0, 1000000000, -1000000000] } },
  ],
  large: [1000, 50000, 100000],
  random(r, n = r.int(0, 8)) { const most = n > 8 ? 1000000000 : r.pick([3, 9, 60]); return { prices: r.ints(n, r.chance(0.6) ? 0 : -most, most) } },
  worst: (n) => ({ prices: Array.from({ length: n }, (_, i) => n - i) }),
  approaches: [{ code: { js: `
function cheaperLater(prices) {
  const sorted = [...new Set(prices)].sort((a, b) => a - b);   //@ ranks
  const ranks = new Map(sorted.map((x, i) => [x, i + 1]));     //@ ranks
  const tree = Array(sorted.length + 1).fill(0);               //@ ranks
  const answer = Array(prices.length).fill(0);
  for (let i = prices.length - 1; i >= 0; i--) {
    const rank = ranks.get(prices[i]);
    for (let r = rank - 1; r > 0; r -= r & -r) {   //@ ask
      answer[i] += tree[r];                      //@ blocks
    }
    for (let r = rank; r < tree.length; r += r & -r) {   //@ add
      tree[r]++;                                 //@ add
    }
  }
  return answer;                                 //@ end
}
` } }],
}
