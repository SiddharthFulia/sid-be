// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const corridor = (n) => Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => (r % 2 === 0 || c === (r % 4 === 1 ? n - 1 : 0) ? 1 : 2)))
export default {
  level: 'easy',
  sections: ['graph-search', 'backtracking'],
  call: {
    name: 'fillArea',
    takes: {
      grid: { type: 'int[][]', label: 'Picture', min: 0, max: 9, least: 1, upTo: 50, most: 6 },
      row: { type: 'int', label: 'Clicked row', min: 0, max: 49 },
      col: { type: 'int', label: 'Clicked column', min: 0, max: 49 },
      colour: { type: 'int', label: 'New colour', min: 0, max: 9 },
    },
    gives: 'int[][]',
    valid({ grid, row, col }) {
      if (!grid[0].length || grid.some((line) => line.length !== grid[0].length)) return 'Picture: all rows need the same number of cells, at least one.'
      if (grid[0].length > 50) return 'Picture: at most 50 cells in a row.'
      if (row >= grid.length || col >= grid[0].length) return 'The clicked cell has to lie inside the picture. Rows and columns are counted from 0.'
    },
  },
  examples: [
    { in: { grid: [[1, 1, 2, 2, 2], [3, 1, 1, 2, 1], [3, 3, 1, 2, 1], [1, 3, 1, 1, 3]], row: 1, col: 2, colour: 5 }, out: [[5, 5, 2, 2, 2], [3, 5, 5, 2, 1], [3, 3, 5, 2, 1], [1, 3, 5, 5, 3]], why: 'Seven cells with a 1 hang together with the clicked one. The two on the right touch the area only at a corner, and the one at the bottom left is cut off by the 3s.' },
    { in: { grid: [[1, 6, 1]], row: 0, col: 0, colour: 6 }, out: [[6, 6, 1]], why: 'The 6 in the middle had this colour before. It is not part of the area, so the filling does not go on behind it.' },
    { in: { grid: [[4, 4], [0, 4]], row: 0, col: 1, colour: 4 }, out: [[4, 4], [0, 4]], why: 'The new colour is the old one, so nothing changes.' },
  ],
  cases: [
    { name: 'One cell', in: { grid: [[7]], row: 0, col: 0, colour: 2 } },
    { name: 'The whole picture', in: { grid: [[3, 3, 3], [3, 3, 3]], row: 1, col: 1, colour: 0 } },
    { name: 'Only the clicked cell', in: { grid: [[1, 2, 1], [2, 1, 2], [1, 2, 1]], row: 1, col: 1, colour: 8 } },
    { name: 'An area in the shape of a U', in: { grid: [[1, 2, 1], [1, 2, 1], [1, 1, 1]], row: 0, col: 2, colour: 3 } },
    { name: 'A ring, clicked in the middle', in: { grid: [[5, 5, 5], [5, 1, 5], [5, 5, 5]], row: 1, col: 1, colour: 5 } },
    { name: 'The new colour lies between two areas', in: { grid: [[2, 2, 9, 2, 2], [9, 9, 9, 2, 0]], row: 0, col: 0, colour: 9 } },
    { name: 'Clicked in the last corner', in: { grid: [[0, 0, 1], [1, 0, 0], [1, 1, 0]], row: 2, col: 2, colour: 1 } },
    { name: 'Same colour as before, large area', in: { grid: [[6, 6, 6], [6, 0, 6], [6, 6, 6]], row: 0, col: 0, colour: 6 } },
  ],
  large: [50],
  random(r, n) {
    const rows = n ?? r.int(1, 5), cols = n ?? r.int(2, 6), main = r.pick([0.55, 0.7])
    const grid = r.list(rows, () => r.list(cols, () => (r.chance(main) ? 1 : r.int(2, 3))))
    return { grid, row: r.int(0, rows - 1), col: r.int(0, cols - 1), colour: r.int(1, 4) }
  },
  worst: (n) => ({ grid: corridor(n), row: n - 1, col: corridor(n)[n - 1].lastIndexOf(1), colour: 3 }),
  approaches: [{ code: { js: `
function fillArea(grid, row, col, colour) {
  const rows = grid.length, cols = grid[0].length, old = grid[row][col];
  if (old === colour) return grid;                   //@ same
  grid[row][col] = colour;                           //@ begin
  const waiting = [[row, col]];                      //@ begin
  for (let i = 0; i < waiting.length; i++) {
    const [r, c] = waiting[i];                       //@ spread
    for (const [y, x] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {   //@ spread
      if (y < 0 || y === rows || x < 0 || x === cols || grid[y][x] !== old) continue;
      grid[y][x] = colour;                           //@ fresh
      waiting.push([y, x]);                          //@ fresh
    }
  }
  return grid;                                       //@ end
}
` } }],
}
