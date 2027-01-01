// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'readSpiral',
    takes: { grid: { type: 'int[][]', label: 'Tiles', min: 0, max: 99, least: 1, upTo: 300, most: 6 } },
    gives: 'int[]',
    valid({ grid }) {
      if (!grid[0].length || grid.some((row) => row.length !== grid[0].length)) return 'Tiles: all rows need the same number of tiles, at least one.'
      if (grid[0].length > 300) return 'Tiles: at most 300 tiles in a row.'
    },
  },
  examples: [
    { in: { grid: [[4, 9, 2, 7], [8, 6, 1, 5], [3, 0, 11, 10]] }, out: [4, 9, 2, 7, 5, 10, 11, 0, 3, 8, 6, 1], why: 'Once around the edge: 4, 9, 2, 7, down to 5 and 10, back over 11, 0 and 3, up to 8. Then the middle row, 6 and 1, from left to right.' },
    { in: { grid: [[1, 2], [3, 4], [5, 6]] }, out: [1, 2, 4, 6, 5, 3], why: 'Only one round. Every tile lies on the edge.' },
    { in: { grid: [[7], [8], [9]] }, out: [7, 8, 9], why: 'A single column is read from top to bottom and that is all.' },
  ],
  cases: [
    { name: 'One tile', in: { grid: [[5]] } },
    { name: 'One row', in: { grid: [[3, 1, 2]] } },
    { name: 'Two by two', in: { grid: [[1, 2], [3, 4]] } },
    { name: 'Two long rows', in: { grid: [[1, 2, 3, 4], [5, 6, 7, 8]] } },
    { name: 'Two long columns', in: { grid: [[1, 2], [3, 4], [5, 6], [7, 8]] } },
    { name: 'A middle tile is left', in: { grid: [[1, 2, 3], [4, 5, 6], [7, 8, 9]] } },
    { name: 'A middle column is left', in: { grid: [[1, 2, 3], [4, 5, 6], [7, 8, 9], [10, 11, 12], [13, 14, 15]] } },
    { name: 'A middle row is left', in: { grid: [[1, 2, 3, 4, 5], [6, 7, 8, 9, 10], [11, 12, 13, 14, 15]] } },
    { name: 'Two full rounds', in: { grid: [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16]] } },
  ],
  large: [300],
  random(r, n) {
    const rows = n ?? r.int(1, 5), cols = n ?? r.int(1, 6)
    return { grid: r.list(rows, () => r.ints(cols, 0, 99)) }
  },
  worst: (n) => ({ grid: Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => (r + c) % 100)) }),
  approaches: [{ code: { js: `
function readSpiral(grid) {
  let top = 0, bottom = grid.length - 1;                              //@ begin
  let left = 0, right = grid[0].length - 1;                           //@ begin
  const read = [];
  while (top <= bottom && left <= right) {
    for (let c = left; c <= right; c++) read.push(grid[top][c]);      //@ across
    top++;                                                            //@ across
    for (let r = top; r <= bottom; r++) read.push(grid[r][right]);    //@ down
    right--;                                                          //@ down
    if (top <= bottom) {                                              //@ back skipRow
      for (let c = right; c >= left; c--) read.push(grid[bottom][c]); //@ back
      bottom--;                                                       //@ back
    }
    if (left <= right) {                                              //@ up skipColumn
      for (let r = bottom; r >= top; r--) read.push(grid[r][left]);   //@ up
      left++;                                                         //@ up
    }
  }
  return read;                                                        //@ end
}
` } }],
}
