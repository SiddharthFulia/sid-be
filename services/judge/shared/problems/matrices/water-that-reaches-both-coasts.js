// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'bothCoasts',
    takes: { heights: { type: 'int[][]', label: 'Heights, row by row', min: 0, max: 9999, least: 1, upTo: 200, most: 6 } },
    gives: 'int[][]',
    valid({ heights }) {
      if (!heights[0].length || heights.some((row) => row.length !== heights[0].length)) return 'Heights: all rows need the same number of cells, at least one.'
      if (heights[0].length > 200) return 'Heights: at most 200 cells in a row.'
    },
  },
  same: 'any order',
  examples: [
    { in: { heights: [[4, 4, 2, 2, 5], [4, 5, 5, 1, 4], [1, 3, 2, 5, 3], [4, 3, 7, 2, 7]] }, out: [[0, 4], [1, 1], [1, 2], [2, 1], [3, 0], [3, 1], [3, 2]], why: 'From row 1, column 2 the water runs up the map to a 2 at the lagoon. It can also run over level ground to the left and then down over 3 and 3 to the open sea.' },
    { in: { heights: [[6, 6, 6], [6, 1, 6], [6, 6, 6]] }, out: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 2], [2, 0], [2, 1], [2, 2]], why: 'The water in the middle stays in its hollow. On the level rim it can run around to both sides.' },
    { in: { heights: [[1, 2, 3], [2, 3, 4]] }, out: [[0, 2], [1, 0], [1, 1], [1, 2]], why: 'From the 1 in the corner every way leads up, and from the 2 on its right water runs only to this 1. So the water of these two reaches only the lagoon.' },
  ],
  cases: [
    { name: 'One cell', in: { heights: [[5]] } },
    { name: 'A single row', in: { heights: [[3, 1, 2]] } },
    { name: 'All level', in: { heights: [[2, 2, 2], [2, 2, 2], [2, 2, 2]] } },
    { name: 'One peak in the middle', in: { heights: [[1, 2, 1], [2, 9, 2], [1, 2, 1]] } },
    { name: 'Lowest and greatest height', in: { heights: [[0, 9999, 0], [9999, 0, 9999], [0, 9999, 0]] } },
    { name: 'Over level ground and round a corner', in: { heights: [[1, 1, 9, 9], [9, 4, 9, 9], [9, 4, 4, 9], [9, 9, 4, 3]] } },
    { name: 'A wall between the coasts', in: { heights: [[1, 1, 1, 8], [1, 1, 8, 2], [1, 8, 2, 2], [8, 2, 2, 2]] } },
    { name: 'Down the lower slope only', in: { heights: [[5, 4, 5, 6], [6, 5, 7, 7], [7, 7, 6, 3], [8, 7, 5, 1]] } },
  ],
  large: [60, 200],
  random(r, n) {
    const rows = n ?? r.int(2, 4), cols = n ?? r.int(2, 5), top = r.pick(n ? [3, 60, 9999] : [3, 5, 9])
    return { heights: r.list(rows, (y) => r.list(cols, (x) => (n && top === 60 ? Math.min(y, x, n - 1 - y, n - 1 - x) * 8 + r.int(0, 12) : r.int(0, top)))) }
  },
  worst: (n) => ({ heights: range(0, n).map((r) => range(0, n).map((c) => (r > 0 && c > 0 && r <= n / 2 && c <= n / 2 ? 1 : 8 + ((r + c) % 2)))) }),
  approaches: [{ code: { js: `
function bothCoasts(heights) {
  const rows = heights.length, cols = heights[0].length;

  function climb(starts) {
    const reached = heights.map(() => Array(cols).fill(false));
    for (const [r, c] of starts) reached[r][c] = true;
    const queue = [...starts];                          //@ coast
    for (let front = 0; front < queue.length; front++) {
      const [r, c] = queue[front];
      for (const [y, x] of [[r - 1, c], [r, c + 1], [r + 1, c], [r, c - 1]]) {
        if (y < 0 || y === rows || x < 0 || x === cols || reached[y][x]) continue;
        if (heights[y][x] >= heights[r][c]) {           //@ climb
          reached[y][x] = true;                         //@ reach
          queue.push([y, x]);                           //@ reach
        }
      }
    }
    return reached;
  }

  const cells = heights.flatMap((row, r) => row.map((_, c) => [r, c]));
  const lagoon = climb(cells.filter(([r, c]) => r === 0 || c === 0));   //@ lagoon
  const sea = climb(cells.filter(([r, c]) => r === rows - 1 || c === cols - 1));   //@ sea
  return cells.filter(([r, c]) => lagoon[r][c] && sea[r][c]);   //@ done
}
` } }],
}
