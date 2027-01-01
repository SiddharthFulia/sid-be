// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function listed(tree) {
  const cells = [tree[0]]
  let row = [tree]
  while (row.length) {
    row = row.flatMap(([, left, right]) => [left, right])
    cells.push(...row.map((t) => (t ? t[0] : null)))
    row = row.filter((t) => t)
  }
  while (cells.at(-1) === null) cells.pop()
  return cells
}
function over(r, row, most, spare = 0) {
  const build = (from, to) => {
    let tree = [row[from], null, null]
    if (to - from > 1) { const cut = r.int(from + 1, to - 1); tree = [r.int(0, most), build(from, cut), build(cut, to)] }
    if (spare > 0 && r.chance(0.4)) { spare--; tree = r.chance(0.5) ? [r.int(0, most), tree, null] : [r.int(0, most), null, tree] }
    return tree
  }
  let whole = build(0, row.length)
  while (spare-- > 0) whole = [r.int(0, most), whole, null]
  return listed(whole)
}
function comb(row, side) {
  const order = side ? row : [...row].reverse()
  let tree = [order.at(-1), null, null]
  for (const v of order.slice(0, -1).reverse()) tree = side ? [1, [v, null, null], tree] : [1, tree, [v, null, null]]
  return listed(tree)
}
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  call: {
    name: 'sameRow',
    takes: {
      first: { type: 'tree', label: 'First mobile, level by level', min: 0, max: 1000, least: 1, upTo: 10000, most: 9 },
      second: { type: 'tree', label: 'Second mobile, level by level', min: 0, max: 1000, least: 1, upTo: 10000, most: 9 },
    },
    gives: 'bool',
  },
  examples: [
    { in: { first: [13, 4, 6, null, 10, 2, 11, 7, 3, 15], second: [8, 7, 5, null, null, 9, 11, 3, 15] }, out: true, why: 'Both show the figures 7, 3, 15, 11. In the first one the 11 hangs highest, in the second one the 7 does, but from left to right the row is the same.' },
    { in: { first: [5, 2, 8, 4, 7], second: [6, 4, 3, null, null, 8, 7] }, out: false, why: 'The same three figures, but 4, 7, 8 is another row than 4, 8, 7.' },
    { in: { first: [4, 1, 7], second: [4, 1] }, out: false, why: 'The first row is 1, 7. The second one stops after the 1.' },
  ],
  hidden: [
    { name: 'Two single figures', in: { first: [3], second: [3] }, breaks: 'Code that begins to look for figures below the top. Here the top is a figure itself, and both show the row 3.' },
    { name: 'A rod with one thing', in: { first: [5, null, 7], second: [7] }, breaks: 'Taking every node for a figure that lacks a child. Rod 5 carries the 7 on its right, so the only figure is the 7.', catches: ['Takes a rod with one thing for a figure'] },
    { name: 'The same figures in another order', in: { first: [1, 2, 9, 6, 3], second: [1, 2, 9, 3, 6] }, breaks: 'Comparing which figures there are, sorted or as a set. Both have 3, 6 and 9, but the rows are 6, 3, 9 and 3, 6, 9.', catches: ['Compares the figures without their order'] },
    { name: 'The first row goes on', in: { first: [8, 2, 1, null, null, 3, 4], second: [8, 2, 3] }, breaks: 'Comparing only as far as the second row reaches. It is 2, 3, and the first one has a 4 behind that.', catches: ['Stops at the end of the shorter row'] },
    { name: 'The second row goes on', in: { first: [6, 6], second: [6, null, 6, 6, 6] }, breaks: 'Comparing only as far as the first row reaches. The second mobile shows one figure 6 more.', catches: ['Stops at the end of the shorter row'] },
    { name: 'Hung at different depths', in: { first: [1, 2, 5, 3, 4], second: [1, 3, 2, null, null, 4, 5] }, breaks: 'Reading the figures floor by floor. That gives 5, 3, 4 and 3, 4, 5, while from left to right both rows are 3, 4, 5.', catches: ['Reads the figures level by level'] },
    { name: 'The same from the top down', in: { first: [1, 2, 5, 3, 4], second: [1, 5, 2, null, null, 3, 4] }, breaks: 'Reading the figures floor by floor. Both times that gives 5, 3, 4, but from left to right the first row is 3, 4, 5.', catches: ['Reads the figures level by level'] },
    { name: 'A figure with the number 0', in: { first: [1, 0, 2], second: [1, 2] }, breaks: 'Asking for the number where the node is meant. A 0 counts as nothing in some languages, and the figure gets lost.' },
    { name: 'No comma in between', in: { first: [5, 1, 23], second: [5, 12, 3] }, breaks: 'Joining the numbers into one text. 1 and 23 then look like 12 and 3, both times 123.', catches: ['Joins the numbers without a comma'] },
    { name: 'Two figures or one', in: { first: [4, 1, 1], second: [11] }, breaks: 'Joining the numbers into one text. Two figures with a 1 are not the same as one with an 11.', catches: ['Joins the numbers without a comma'] },
    { name: 'Smallest and largest number', in: { first: [1000, 0, 1000], second: [0, 0, 1000] }, breaks: 'Comparing the rods as well. The tops 1000 and 0 differ, but both rows are 0, 1000.' },
    { name: '500 levels each', size: 500, make: (r, n) => { const row = r.ints(n, 0, 1000); return { first: comb(row, 0), second: comb(row, 1) } }, want: () => true, breaks: 'Reading floor by floor: in the first mobile the last figure hangs highest, in the second one the first figure does.', catches: ['Reads the figures level by level'] },
    { name: 'Largest size, other rods', size: 10000, make: (r, n) => { const row = r.ints(n / 2 | 0, 0, 1000); return { first: over(r, row, 1000, n - 2 * row.length + 1), second: over(r, row, 1000, n - 2 * row.length + 1) } }, want: () => true, breaks: 'Any comparison that looks at the rods. 5,000 figures agree, and hardly two rods hang in the same place.', catches: ['Reads the figures level by level'] },
    { name: 'Largest size, two figures swapped', size: 10000, make: (r, n) => { const row = r.ints(n / 2 | 0, 1, 900), other = [...row]; row.push(1, 11); other.push(11, 1); return { first: over(r, row.slice(2), 1000, n - 2 * (row.length - 2) + 1), second: over(r, other.slice(2), 1000, n - 2 * (row.length - 2) + 1) } }, want: () => false, breaks: 'Comparing sums, sets or sorted rows. Only the last two of 5,000 figures have changed places, a 1 and an 11.', catches: ['Compares the figures without their order', 'Joins the numbers without a comma'] },
  ],
  random(r, n = r.int(1, 9)) {
    const most = n > 9 ? 1000 : 4, row = r.ints(r.int(Math.max(1, n >> 2), Math.ceil(n / 2)), 0, most), other = [...row], way = r.int(0, 5), i = r.int(0, row.length - 1), j = r.int(0, row.length - 1)
    if (way === 0) [other[i], other[j]] = [other[j], other[i]]
    if (way === 1 && row.length > 1) other.pop()
    if (way === 2) other[i] = r.int(0, most)
    return { first: over(r, row, most, r.int(0, n - 2 * row.length + 1)), second: over(r, other, most, r.int(0, n - 2 * other.length + 1)) }
  },
  worst(n) { const row = range(0, n >> 1); return { first: over({ int: (a, b) => (a + b) >> 1, chance: () => false }, row, 9), second: over({ int: (a, b) => (a + b) >> 1, chance: () => false }, row, 9) } },
  approaches: [{ code: { js: `
function sameRow(first, second) {
  function nextFigure(waiting) {
    for (;;) {
      const node = waiting.pop();                            //@ figure
      if (!node.left && !node.right) return node.value;      //@ figure
      if (node.right) waiting.push(node.right);
      if (node.left) waiting.push(node.left);
    }
  }

  const one = [first], two = [second];                       //@ begin
  while (one.length > 0 && two.length > 0) {
    if (nextFigure(one) !== nextFigure(two)) return false;   //@ figure differ
  }
  return one.length === two.length;                          //@ end
}
` } }],
}
