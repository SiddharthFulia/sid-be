// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['matrices'],
  call: {
    name: 'hasPrice',
    takes: {
      prices: { type: 'int[][]', label: 'Price list', min: 0, max: 1000000, least: 1, upTo: 300, most: 6 },
      voucher: { type: 'int', label: 'Voucher', min: 0, max: 1000000 },
    },
    gives: 'bool',
    valid({ prices }) {
      const cols = prices[0].length
      if (!cols || prices.some((row) => row.length !== cols)) return 'Price list: all rows need the same number of prices, at least one.'
      if (cols > 300) return 'Price list: at most 300 prices in a row.'
      if (prices.some((row, r) => row.some((x, c) => (c && row[c - 1] > x) || (r && prices[r - 1][c] > x)))) return 'Price list: no price may be lower than the one to its left or the one above it.'
    },
  },
  examples: [
    { in: { prices: [[3, 7, 12, 16, 21], [5, 9, 14, 19, 24], [8, 13, 18, 22, 27], [11, 15, 20, 25, 30]], voucher: 13 }, out: true, why: 'The frame of the third height and the second width costs 13.' },
    { in: { prices: [[2, 6, 9], [4, 11, 17]], voucher: 10 }, out: false, why: '9 is too cheap and 11 too dear. Nothing costs exactly 10.' },
    { in: { prices: [[5], [5], [8]], voucher: 5 }, out: true, why: 'There may be a single width, and two frames may cost the same.' },
  ],
  cases: [
    { name: 'One price, the right one', in: { prices: [[6]], voucher: 6 } },
    { name: 'Right before a price one euro higher', in: { prices: [[1, 4, 5], [6, 8, 9]], voucher: 4 } },
    { name: 'In the bottom left corner', in: { prices: [[1, 3, 7], [2, 7, 9], [4, 8, 12]], voucher: 4 } },
    { name: 'In the bottom right corner', in: { prices: [[1, 2, 3], [2, 4, 6], [3, 6, 9]], voucher: 9 } },
    { name: 'In the top right corner', in: { prices: [[1, 5, 10], [2, 6, 11], [3, 7, 12]], voucher: 10 } },
    { name: 'In every range, but not there', in: { prices: [[1, 4, 9, 20], [2, 8, 15, 22], [5, 11, 17, 25]], voucher: 10 } },
    { name: 'Cheaper than everything', in: { prices: [[3, 5], [4, 8]], voucher: 1 } },
    { name: 'Dearer than everything', in: { prices: [[3, 5], [4, 8]], voucher: 40 } },
    { name: 'Many equal prices', in: { prices: [[2, 2, 2], [2, 2, 7], [2, 7, 7]], voucher: 7 } },
    { name: 'Lowest and highest price', in: { prices: [[0, 999999], [1, 1000000]], voucher: 1000000 } },
    { name: 'A price of 0', in: { prices: [[0, 2], [1, 3]], voucher: 0 } },
    { name: 'At the start of the second row', in: { prices: [[1, 3, 9], [4, 6, 10], [5, 8, 12]], voucher: 4 } },
  ],
  large: [300],
  random(r, n) {
    const rows = n ?? r.int(1, 5), cols = n ?? r.int(1, 5), prices = []
    for (let y = 0; y < rows; y++) { prices.push([]); for (let x = 0; x < cols; x++) prices[y].push(Math.max(prices[y - 1]?.[x] ?? 0, prices[y][x - 1] ?? 0) + r.int(0, n ? 900 : 6)) }
    return { prices, voucher: r.chance(0.5) ? r.pick(r.pick(prices)) : r.int(0, prices[rows - 1][cols - 1] + 2) }
  },
  worst: (n) => ({ prices: Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => 2 * (r + c))), voucher: 2 * n - 1 }),
  approaches: [{ code: { js: `
function hasPrice(prices, voucher) {
  let r = 0, c = prices[0].length - 1;        //@ begin
  while (r < prices.length && c >= 0) {
    if (prices[r][c] === voucher) return true;   //@ found
    if (prices[r][c] > voucher) c--;          //@ left
    else r++;                                 //@ down
  }
  return false;                               //@ none
}
` } }],
}
