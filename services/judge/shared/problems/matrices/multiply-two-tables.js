// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (n, from = 0) => Array.from({ length: n }, (_, i) => from + i)
export default {
  level: 'easy',
  call: {
    name: 'costInShops',
    takes: {
      amounts: { type: 'int[][]', label: 'Packs, a row per cake', min: 0, max: 50, least: 1, upTo: 100, most: 4 },
      prices: { type: 'int[][]', label: 'Prices, a row per ingredient', min: 0, max: 99, least: 1, upTo: 100, most: 4 },
    },
    gives: 'int[][]',
    valid({ amounts, prices }) {
      if (!amounts[0].length || amounts.some((row) => row.length !== amounts[0].length)) return 'Packs: all rows need the same number of columns, at least one.'
      if (!prices[0].length || prices.some((row) => row.length !== prices[0].length)) return 'Prices: all rows need the same number of columns, at least one.'
      if (amounts[0].length !== prices.length) return 'The first table needs as many columns as the second one has rows, one for each ingredient.'
      if (prices[0].length > 100) return 'Prices: at most 100 shops.'
    },
  },
  examples: [
    { in: { amounts: [[2, 0, 1], [1, 3, 0]], prices: [[4, 5, 3, 6], [2, 1, 4, 2], [3, 6, 5, 1]] }, out: [[11, 16, 11, 13], [10, 8, 15, 12]], why: 'Cake 0 needs 2 packs of ingredient 0 and 1 pack of ingredient 2. In shop 0 that is 2 · 4 + 1 · 3 = 11.' },
    { in: { amounts: [[5, 2]], prices: [[3], [7]] }, out: [[29]], why: 'One cake and one shop: 5 · 3 + 2 · 7 = 29.' },
    { in: { amounts: [[2], [3]], prices: [[4, 10]] }, out: [[8, 20], [12, 30]], why: 'With a single ingredient every amount meets every price once.' },
  ],
  cases: [
    { name: 'Two single numbers', in: { amounts: [[6]], prices: [[7]] } },
    { name: 'Two by two', in: { amounts: [[1, 2], [3, 4]], prices: [[5, 6], [7, 8]] } },
    { name: 'A cake that needs nothing', in: { amounts: [[0, 0], [2, 1]], prices: [[3, 4], [5, 6]] } },
    { name: 'One pack of one ingredient for each cake', in: { amounts: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], prices: [[2, 9], [4, 3], [8, 5]] } },
    { name: 'One cake, many shops', in: { amounts: [[1, 2]], prices: [[1, 2, 3, 4, 5], [5, 4, 3, 2, 1]] } },
    { name: 'Many cakes, one shop', in: { amounts: [[1, 1], [2, 0], [0, 4], [3, 3]], prices: [[10], [1]] } },
    { name: 'Five ingredients', in: { amounts: [[1, 0, 2, 0, 3], [0, 4, 0, 5, 0]], prices: [[1, 2], [3, 4], [5, 6], [7, 8], [9, 10]] } },
    { name: 'A shop where all is free', in: { amounts: [[3, 1], [2, 2]], prices: [[0, 7], [0, 9]] } },
    { name: 'The largest amounts and prices', in: { amounts: [[50, 50], [50, 50]], prices: [[99, 99], [99, 99]] } },
  ],
  large: [100],
  random(r, n) {
    const cakes = n ?? r.int(1, 4), kinds = n ?? r.int(1, 4), shops = n ?? r.int(1, 4)
    return { amounts: r.list(cakes, () => r.list(kinds, () => (r.chance(0.4) ? 0 : r.int(1, n ? 50 : 9)))), prices: r.list(kinds, () => r.ints(shops, 0, n ? 99 : 12)) }
  },
  worst: (n) => ({ amounts: range(n).map((c) => range(n).map((i) => 50 - ((c + i) % 7))), prices: range(n).map((i) => range(n).map((s) => 99 - ((i * 3 + s) % 11))) }),
  approaches: [{ code: { js: `
function costInShops(amounts, prices) {
  const cost = amounts.map(() => Array(prices[0].length).fill(0));   //@ begin
  for (let c = 0; c < amounts.length; c++) {
    for (let i = 0; i < prices.length; i++) {
      const packs = amounts[c][i];
      if (packs === 0) continue;                      //@ skip
      for (let s = 0; s < prices[i].length; s++) {
        cost[c][s] += packs * prices[i][s];           //@ add
      }
    }
  }
  return cost;                                        //@ end
}
` } }],
}
