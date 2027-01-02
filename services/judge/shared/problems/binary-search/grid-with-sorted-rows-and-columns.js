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
  hidden: [
    { name: 'One price, the right one', in: { prices: [[6]], voucher: 6 }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'Right before a price one euro higher', in: { prices: [[1, 4, 5], [6, 8, 9]], voucher: 4 }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'In the bottom left corner', in: { prices: [[1, 3, 7], [2, 7, 9], [4, 8, 12]], voucher: 4 }, breaks: 'Code that goes right along the first row and then straight down.', catches: ['Takes the grid for one long sorted list', 'Goes right along the first row and then straight down'] },
    { name: 'In the bottom right corner', in: { prices: [[1, 2, 3], [2, 4, 6], [3, 6, 9]], voucher: 9 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'In the top right corner', in: { prices: [[1, 5, 10], [2, 6, 11], [3, 7, 12]], voucher: 10 }, breaks: 'Code that searches only the last row that begins low enough.', catches: ['Takes the grid for one long sorted list', 'Searches only the last row that begins low enough'] },
    { name: 'In every range, but not there', in: { prices: [[1, 4, 9, 20], [2, 8, 15, 22], [5, 11, 17, 25]], voucher: 10 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Cheaper than everything', in: { prices: [[3, 5], [4, 8]], voucher: 1 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Dearer than everything', in: { prices: [[3, 5], [4, 8]], voucher: 40 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Many equal prices', in: { prices: [[2, 2, 2], [2, 2, 7], [2, 7, 7]], voucher: 7 }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'Lowest and highest price', in: { prices: [[0, 999999], [1, 1000000]], voucher: 1000000 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'A price of 0', in: { prices: [[0, 2], [1, 3]], voucher: 0 }, breaks: 'Code that takes the price 0 for an empty place.' },
    { name: 'At the start of the second row', in: { prices: [[1, 3, 9], [4, 6, 10], [5, 8, 12]], voucher: 4 }, breaks: 'Code that takes the grid for one long sorted list, or that goes right along the first row and then straight down.', catches: ['Takes the grid for one long sorted list', 'Goes right along the first row and then straight down'] },
    { name: 'Random, size 300', size: 300, make: 'random', breaks: 'Code that does much more than it has to. This is the largest size there is.' },
    { name: 'Hardest, size 300', size: 300, make: 'worst', breaks: 'Work that grows faster than it has to, on the input that makes the most of it.' },
  ],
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
