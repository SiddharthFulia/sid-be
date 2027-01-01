// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'turnGrid',
    takes: { grid: { type: 'int[][]', label: 'Grid', min: 0, max: 99, least: 1, upTo: 300, most: 6 } },
    gives: 'int[][]',
    valid: ({ grid }) => (grid.some((row) => row.length !== grid.length) ? 'Grid: it has to be square, with as many columns as rows.' : undefined),
  },
  examples: [
    { in: { grid: [[0, 1, 2, 3], [10, 11, 12, 13], [20, 21, 22, 23], [30, 31, 32, 33]] }, out: [[30, 20, 10, 0], [31, 21, 11, 1], [32, 22, 12, 2], [33, 23, 13, 3]], why: 'Here each number says where it comes from: 12 stood in row 1, column 2. The left edge 0, 10, 20, 30 becomes the top edge, read from the bottom up.' },
    { in: { grid: [[5, 8], [1, 9]] }, out: [[1, 5], [9, 8]], why: 'The 5 moves from the top left to the top right, the 8 down, the 9 to the left and the 1 up.' },
    { in: { grid: [[7]] }, out: [[7]], why: 'A single point looks the same after every turn.' },
  ],
  cases: [
    { name: 'Three by three, with a fixed middle', in: { grid: [[1, 2, 3], [4, 5, 6], [7, 8, 9]] } },
    { name: 'All the same', in: { grid: [[4, 4], [4, 4]] } },
    { name: 'One bright point', in: { grid: [[0, 99, 0], [0, 0, 0], [0, 0, 0]] } },
    { name: 'Same on both sides of the diagonal', in: { grid: [[1, 2, 3], [2, 1, 4], [3, 4, 1]] } },
    { name: 'Rows that read the same backwards', in: { grid: [[1, 2, 1], [3, 4, 3], [5, 6, 5]] } },
    { name: 'Five by five', in: { grid: Array.from({ length: 5 }, (_, r) => Array.from({ length: 5 }, (_, c) => 5 * r + c)) } },
  ],
  large: [300],
  random: (r, n = r.int(1, 5)) => ({ grid: r.list(n, () => r.ints(n, 0, n > 5 ? 99 : 30)) }),
  worst: (n) => ({ grid: Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => (r * 7 + c * 3) % 100)) }),
  approaches: [{ code: { js: `
function turnGrid(grid) {
  const n = grid.length;                        //@ begin
  for (let r = 0; r < n; r++) {
    for (let c = r + 1; c < n; c++) {
      [grid[r][c], grid[c][r]] = [grid[c][r], grid[r][c]];   //@ mirror
    }
  }
  for (const row of grid) row.reverse();        //@ rows
  return grid;                                  //@ end
}
` } }],
}
