// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const cellsOf = (heights) => heights.flatMap((row, r) => row.map((_, c) => [r, c]))
const upTo = (heights, level) => cellsOf(heights).filter(([r, c]) => heights[r][c] <= level)
export default {
  level: 'medium',
  sections: ['heaps', 'matrices'],
  call: {
    name: 'kthHeight',
    takes: {
      heights: { type: 'int[][]', label: 'Heights of the squares', min: 0, max: 1000000, least: 1, upTo: 300, most: 5 },
      k: { type: 'int', label: 'Which square, k', min: 1, max: 90000, most: 25 },
    },
    gives: 'int',
    valid({ heights, k }) {
      const n = heights.length
      if (heights.some((row) => row.length !== n)) return 'Heights of the squares: the grid needs as many columns as rows.'
      if (heights.some((row, r) => row.some((x, c) => (c && row[c - 1] > x) || (r && heights[r - 1][c] > x)))) return 'Heights of the squares: none may be lower than the one to its left or the one above it.'
      if (k > n * n) return `Which square, k: there ${n === 1 ? 'is only 1 square' : `are only ${n * n} squares`}.`
    },
  },
  examples: [
    { in: { heights: [[2, 6, 11, 15], [4, 9, 13, 17], [8, 12, 14, 21], [9, 16, 19, 23]], k: 7 }, out: 11, why: 'In rising order the heights begin with 2, 4, 6, 8, 9, 9 and 11. The seventh is 11.' },
    { in: { heights: [[1, 5], [3, 9]], k: 3 }, out: 5, why: 'The order is 1, 3, 5, 9. The third square lies in the first row.' },
    { in: { heights: [[7, 7, 7], [7, 7, 8], [7, 8, 8]], k: 6 }, out: 7, why: 'Six squares are 7 high. The first six all go under at this height.' },
  ],
  hidden: [
    { name: 'One square', in: { heights: [[5]], k: 1 }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'The very first', in: { heights: [[3, 4, 9], [5, 8, 10], [6, 11, 12]], k: 1 }, breaks: 'Code that counts k from 0.', catches: ['Counts k from 0'] },
    { name: 'The very last', in: { heights: [[3, 4, 9], [5, 8, 10], [6, 11, 12]], k: 9 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'A flat meadow', in: { heights: [[4, 4], [4, 4]], k: 3 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Rows that follow each other', in: { heights: [[1, 2, 3], [4, 5, 6], [7, 8, 9]], k: 5 }, breaks: 'Code that counts k from 0.', catches: ['Counts k from 0'] },
    { name: 'A steep first column', in: { heights: [[1, 20, 30], [2, 21, 31], [3, 22, 32]], k: 4 }, breaks: 'Code that counts the squares row by row.', catches: ['Counts the squares row by row', 'Counts k from 0'] },
    { name: 'Large gaps between the heights', in: { heights: [[0, 100], [300, 900]], k: 2 }, breaks: 'Code that stops at the first level with exactly k squares.', catches: ['Stops at the first level with exactly k squares', 'Counts k from 0'] },
    { name: 'Equal heights around the answer', in: { heights: [[1, 3, 3], [3, 3, 6], [3, 7, 8]], k: 7 }, breaks: 'Code that counts equal heights only once.', catches: ['Counts the squares row by row', 'Counts equal heights only once', 'Counts k from 0'] },
    { name: 'Lowest and highest value', in: { heights: [[0, 1000000], [1000000, 1000000]], k: 2 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'The very last square', in: { heights: Array.from({ length: 300 }, (_, r) => Array.from({ length: 300 }, (_, c) => r * 300 + c)), k: 90000 }, breaks: 'A search that stops one short of the largest height.' },
    { name: 'Random, size 300', size: 300, make: 'random', breaks: 'Code that counts the squares row by row, or that counts equal heights only once.', catches: ['Counts the squares row by row', 'Counts equal heights only once'] },
    { name: 'Hardest, size 300', size: 300, make: 'worst', breaks: 'Code that stops at the first level with exactly k squares, or that counts equal heights only once.', catches: ['Counts equal heights only once', 'Stops at the first level with exactly k squares', 'Counts k from 0'] },
  ],
  random(r, n) {
    const size = n ?? r.int(1, 4), heights = []
    for (let y = 0; y < size; y++) { heights.push([]); for (let x = 0; x < size; x++) heights[y].push(Math.max(heights[y - 1]?.[x] ?? 0, heights[y][x - 1] ?? 0) + r.int(0, n ? 900 : 6)) }
    return { heights, k: r.int(1, size * size) }
  },
  worst: (n) => ({ heights: range(0, n).map((r) => range(0, n).map((c) => 3 * r + 3 * c)), k: Math.max(1, n * n - 1) }),
  approaches: [{ code: { js: `
function kthHeight(heights, k) {
  const n = heights.length;
  let lo = heights[0][0] - 1, hi = heights[n - 1][n - 1];   //@ begin
  while (hi - lo > 1) {
    const level = Math.floor((lo + hi) / 2);
    if (countUpTo(heights, level) >= k) hi = level;   //@ enough
    else lo = level;                          //@ few
  }
  return hi;                                  //@ done
}

function countUpTo(heights, level) {
  let count = 0, c = heights.length - 1;
  for (const row of heights) {
    while (c >= 0 && row[c] > level) c--;
    count += c + 1;
  }
  return count;
}
` } }],
}
