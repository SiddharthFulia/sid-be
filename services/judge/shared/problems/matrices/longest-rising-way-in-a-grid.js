// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (n, from = 0) => Array.from({ length: n }, (_, i) => from + i)
const list = (words) => words.join(', ').replace(/, (?=[^,]*$)/, ' and ')
export default {
  level: 'hard',
  sections: ['graph-search', 'dp-grids'],
  call: {
    name: 'longestClimb',
    takes: { heights: { type: 'int[][]', label: 'Heights, row by row', min: 0, max: 9999, least: 1, upTo: 60, most: 6 } },
    gives: 'int',
    valid({ heights }) {
      if (!heights[0].length || heights.some((row) => row.length !== heights[0].length)) return 'Heights: all rows need the same number of cells, at least one.'
      if (heights[0].length > 60) return 'Heights: at most 60 cells in a row.'
    },
  },
  examples: [
    { in: { heights: [[2, 6, 8, 1], [3, 4, 9, 5], [3, 5, 2, 8]] }, out: 6, why: 'The climb 2, 3, 4, 6, 8, 9 begins at the upper left. From the 4 the goat has to choose the 6. The 5 looks like the smaller step, but there the climb is over.' },
    { in: { heights: [[7, 7], [7, 7]] }, out: 1, why: 'All cells are level, so the goat stays where it is. This cell counts.' },
    { in: { heights: [[1, 2, 3], [6, 5, 4], [7, 8, 9]] }, out: 9, why: 'One climb winds through all cells.' },
  ],
  cases: [
    { name: 'A single cell', in: { heights: [[5]] } },
    { name: 'A single row with a dip', in: { heights: [[4, 6, 3, 5, 8, 9]] } },
    { name: 'A single column, falling', in: { heights: [[9], [7], [7], [2], [0]] } },
    { name: 'A short step into a dead end', in: { heights: [[1, 5, 6, 7], [2, 0, 0, 0]] } },
    { name: 'The long climb begins with a big step', in: { heights: [[4, 1, 3], [5, 6, 2], [9, 8, 7]] } },
    { name: 'A terrace cuts the climb', in: { heights: [[1, 2, 2, 3, 4], [9, 9, 9, 9, 9]] } },
    { name: 'Longer by a detour', in: { heights: [[1, 9, 8], [2, 0, 7], [3, 5, 6]] } },
    { name: 'The lowest cell is a bad start', in: { heights: [[0, 9, 5], [9, 9, 6], [2, 8, 7]] } },
    { name: 'A spiral up to the middle', in: { heights: [[1, 2, 3, 4], [12, 13, 14, 5], [11, 16, 15, 6], [10, 9, 8, 7]] } },
    { name: 'Diagonal neighbours only', in: { heights: [[1, 0, 3], [0, 2, 0], [3, 0, 4]] } },
    { name: 'From the lowest to the highest', in: { heights: [[9999, 0]] } },
  ],
  large: [6, 60],
  random(r, n) {
    const rows = n ?? r.int(1, 4), cols = n ?? r.int(1, 5), high = n ? 9999 : r.pick([4, 9, 15])
    return { heights: r.list(rows, () => r.ints(cols, 0, high)) }
  },
  worst: (n) => ({ heights: range(n).map((r) => range(n).map((c) => r + c)) }),
  approaches: [{ code: { js: `
function longestClimb(heights) {
  const rows = heights.length, cols = heights[0].length;
  const around = (r, c) => [[r - 1, c], [r, c + 1], [r + 1, c], [r, c - 1]]
    .filter(([y, x]) => y >= 0 && y < rows && x >= 0 && x < cols);

  const wait = heights.map(() => Array(cols).fill(0));
  let layer = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      for (const [y, x] of around(r, c)) {
        if (heights[y][x] > heights[r][c]) wait[r][c]++;  //@ count
      }
      if (wait[r][c] === 0) layer.push([r, c]);           //@ count
    }
  }
  let layers = 0;
  while (layer.length > 0) {
    layers++;                                             //@ layer
    const next = [];
    for (const [r, c] of layer) {
      for (const [y, x] of around(r, c)) {
        if (heights[y][x] >= heights[r][c]) continue;
        wait[y][x]--;                                     //@ tell
        if (wait[y][x] === 0) next.push([y, x]);          //@ tell
      }
    }
    layer = next;
  }
  return layers;                                          //@ end
}
` } }],
}
