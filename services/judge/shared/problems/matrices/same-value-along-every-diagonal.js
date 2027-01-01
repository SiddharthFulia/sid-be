// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (n, from = 0) => Array.from({ length: n }, (_, i) => from + i)
export default {
  level: 'easy',
  call: {
    name: 'stripesHold',
    takes: { floor: { type: 'int[][]', label: 'Floor, row by row', min: 0, max: 99, least: 1, upTo: 200, most: 5 } },
    gives: 'bool',
    valid({ floor }) {
      if (!floor[0].length || floor.some((row) => row.length !== floor[0].length)) return 'Floor: all rows need the same number of tiles, at least one.'
      if (floor[0].length > 200) return 'Floor: at most 200 tiles in a row.'
    },
  },
  examples: [
    { in: { floor: [[3, 1, 4, 2], [5, 3, 1, 4], [2, 5, 3, 1]] }, out: true, why: 'The stripes from the lower left to the upper right are 2, then 5 5, then 3 3 3, then 1 1 1, then 4 4, then 2. None of them changes its colour.' },
    { in: { floor: [[3, 1, 4], [5, 3, 1], [2, 6, 3]] }, out: false, why: 'The stripe that begins with the 5 in row 1 goes on with a 6.' },
    { in: { floor: [[8, 1, 7, 2]] }, out: true, why: 'With one row no tile has another one below it, so no stripe can be broken.' },
  ],
  cases: [
    { name: 'A single tile', in: { floor: [[4]] } },
    { name: 'A single column', in: { floor: [[4], [9], [1]] } },
    { name: 'A short stripe on the left is broken', in: { floor: [[1, 2], [3, 1], [4, 8]] } },
    { name: 'Only the longest stripe is right', in: { floor: [[7, 1, 2], [3, 7, 4], [5, 6, 7]] } },
    { name: 'Broken below the longest stripe', in: { floor: [[1, 2, 3], [4, 1, 2], [5, 4, 1], [6, 8, 4]] } },
    { name: 'Broken at the last tile', in: { floor: [[1, 2, 3, 4], [5, 1, 2, 3], [6, 5, 1, 9]] } },
    { name: 'Stripes that lean the other way', in: { floor: [[1, 2, 3], [2, 3, 4], [3, 4, 5]] } },
    { name: 'One colour everywhere', in: { floor: [[5, 5, 5], [5, 5, 5]] } },
    { name: 'High and narrow', in: { floor: [[1, 2], [3, 1], [4, 3], [5, 4]] } },
    { name: 'Equal colours in each column', in: { floor: [[1, 2, 3], [1, 2, 3]] } },
  ],
  large: [200],
  random(r, n) {
    const rows = n ?? r.int(1, 5), cols = n ?? r.int(1, 5), stripes = r.ints(rows + cols, 0, n ? 99 : r.pick([2, 9, 30]))
    const floor = range(rows).map((y) => range(cols).map((x) => stripes[x - y + rows - 1]))
    if (rows > 1 && cols > 1 && r.chance(0.5)) floor[r.int(1, rows - 1)][r.int(1, cols - 1)] = r.int(0, 99)
    return { floor }
  },
  worst: (n) => ({ floor: range(n).map((r) => range(n).map((c) => (c - r + n) % 100)) }),
  approaches: [{ code: { js: `
function stripesHold(floor) {
  for (let r = 1; r < floor.length; r++) {        //@ begin
    for (let c = 1; c < floor[0].length; c++) {
      if (floor[r][c] !== floor[r - 1][c - 1]) {  //@ compare
        return false;                             //@ wrong
      }
    }
  }
  return true;                                    //@ end
}
` } }],
}
