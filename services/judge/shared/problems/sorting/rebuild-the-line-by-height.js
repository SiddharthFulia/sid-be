// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const TALLEST = 400
const numbersOf = (line) => {
  const seen = Array(TALLEST + 1).fill(0)
  return line.map((h) => { let n = 0; for (let x = h; x <= TALLEST; x++) n += seen[x]; seen[h]++; return n })
}
const mixed = (line, order) => { const number = numbersOf(line); return { heights: order.map((i) => line[i]), before: order.map((i) => number[i]) } }
const fits = ({ heights, before }) => {
  if (heights.length !== before.length) return 'Every pot needs a height and a number.'
  const pots = heights.map((h, i) => [h, before[i]]).sort((a, b) => b[0] - a[0] || a[1] - b[1])
  const odd = pots.find(([h, k], i) => k > i || (i && pots[i - 1][0] === h && pots[i - 1][1] === k))
  return odd ? `There is no row in which a flower of ${odd[0]} cm has ${odd[1]} in front of it that are as tall or taller.` : undefined
}
export default {
  level: 'medium',
  call: {
    name: 'rebuildRow',
    takes: {
      heights: { type: 'int[]', label: 'Heights', min: 10, max: TALLEST, least: 1, upTo: 20000, most: 8 },
      before: { type: 'int[]', label: 'Numbers', min: 0, max: 19999, least: 1, upTo: 20000, most: 8 },
    },
    gives: 'int[]',
    valid: fits,
  },
  examples: [
    { in: { heights: [70, 40, 90, 80, 50, 70, 60, 90], before: [3, 2, 1, 2, 0, 1, 3, 0] }, out: [50, 90, 40, 70, 90, 60, 70, 80], why: 'Check the 40: in front of it stand 50 and 90, both at least as tall, and its number is 2. The 80 at the end has 2 as well, because only the two 90 count.' },
    { in: { heights: [55, 30, 55], before: [0, 1, 1] }, out: [55, 30, 55], why: 'Only one 55 has the number 0, so it is in front. If the other 55 came second, the 30 would have two taller flowers in front.' },
    { in: { heights: [20, 45, 35], before: [0, 0, 0] }, out: [20, 35, 45], why: 'Nobody has a flower of the same height or a taller one in front, so the row rises.' },
  ],
  cases: [
    { name: 'One pot', in: { heights: [10], before: [0] } },
    { name: 'All equally tall', in: mixed([60, 60, 60, 60, 60], [3, 0, 4, 1, 2]) },
    { name: 'The row falls', in: mixed([90, 80, 60, 50, 20], [2, 4, 0, 3, 1]) },
    { name: 'The row rises', in: mixed([20, 30, 40, 70, 80], [4, 1, 3, 0, 2]) },
    { name: 'Two equal ones in front of a tall one', in: mixed([90, 70, 70, 90], [2, 3, 1, 0]) },
    { name: 'The smallest stands last', in: mixed([50, 80, 80, 50, 60, 20], [5, 3, 0, 4, 2, 1]) },
    { name: 'Smallest and largest height', in: mixed([400, 10, 399, 400, 10, 11], [1, 5, 2, 0, 4, 3]) },
  ],
  large: [1000, 20000],
  random(r, n = r.int(1, 8)) {
    const tall = r.pick([3, 6, 9]), line = Array.from({ length: n }, () => (n > 8 ? r.int(10, TALLEST) : 10 * r.int(1, tall)))
    return mixed(line, r.shuffle(range(0, n)))
  },
  worst: (n) => mixed(range(0, n).map((i) => 10 + Math.floor((i * (TALLEST - 10)) / n)), range(0, n).reverse()),
  approaches: [{ code: { js: `
function rebuildRow(heights, before) {
  const n = heights.length, order = heights.map((_, i) => i);
  const later = (a, b) => heights[a] - heights[b] || before[b] - before[a];
  order.sort(later);                             //@ order
  let size = 1;
  while (size < n) size *= 2;
  const free = Array(2 * size).fill(0).fill(1, size, size + n);
  for (let node = size - 1; node > 0; node--) {
    free[node] = free[2 * node] + free[2 * node + 1];   //@ tree
  }
  const row = Array(n);
  for (const pot of order) {
    let node = 1, left = before[pot];
    while (node < size) {
      free[node]--;                              //@ less
      node *= 2;
      if (free[node] <= left) {                  //@ down
        left -= free[node];                      //@ skip
        node++;                                  //@ skip
      }
    }
    free[node] = 0;
    row[node - size] = heights[pot];             //@ put
  }
  return row;                                    //@ end
}
` } }],
}
