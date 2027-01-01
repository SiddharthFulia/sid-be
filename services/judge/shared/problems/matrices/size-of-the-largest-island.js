// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['graph-search'],
  call: {
    name: 'largestIsland',
    takes: { bay: { type: 'string[]', label: 'Rows of the map', least: 1, upTo: 300, most: 7 } },
    gives: 'int',
    valid({ bay }) {
      if (!bay[0].length || bay.some((row) => row.length !== bay[0].length)) return 'Map: all rows need the same number of cells, at least one.'
      if (bay[0].length > 300) return 'Map: at most 300 cells in a row.'
      if (bay.some((row) => /[^#.]/.test(row))) return 'Map: use # for land and . for water.'
    },
  },
  examples: [
    { in: { bay: ['#..#.#', '#..###', '##....', '..##.#'] }, out: 5, why: 'The island at the upper right has 5 cells. The one on the left has 4. It touches two more cells below, but only at a corner, so they do not count for it.' },
    { in: { bay: ['.#.', '#.#', '.#.'] }, out: 1, why: 'Four cells that touch only at corners are four islands of size 1.' },
    { in: { bay: ['....', '....'] }, out: 0, why: 'There is no land, so the largest size is 0.' },
  ],
  cases: [
    { name: 'One cell of land', in: { bay: ['#'] } },
    { name: 'One cell of water', in: { bay: ['.'] } },
    { name: 'All land', in: { bay: ['####', '####', '####'] } },
    { name: 'The largest comes first', in: { bay: ['###.#', '##...', '...##'] } },
    { name: 'The largest comes last', in: { bay: ['#.#..', '...##', '#.###'] } },
    { name: 'Two of the same size', in: { bay: ['##.##', '#...#'] } },
    { name: 'A spiral', in: { bay: ['#####', '....#', '###.#', '#...#', '#####'] } },
    { name: 'A comb with four teeth', in: { bay: ['#.#.#.#', '#.#.#.#', '#######'] } },
    { name: 'A step to the left', in: { bay: ['..##', '###.', '#...', '..##'] } },
    { name: 'A single column', in: { bay: ['#', '#', '.', '#', '#', '#'] } },
  ],
  large: [80, 300],
  random(r, n) {
    const rows = n ?? r.int(2, 5), cols = n ?? r.int(2, 6), land = r.pick([0.45, 0.58, 0.7])
    return { bay: r.list(rows, () => r.list(cols, () => (r.chance(land) ? '#' : '.')).join('')) }
  },
  worst: (n) => ({ bay: range(0, n).map((r) => (r < n / 2 ? '#'.repeat(n / 2) + '.'.repeat(n / 2) : '.'.repeat(n))) }),
  approaches: [{ code: { js: `
function largestIsland(bay) {
  const rows = bay.length, cols = bay[0].length;
  const marked = bay.map(() => Array(cols).fill(false));
  let best = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (bay[r][c] === "." || marked[r][c]) continue;
      marked[r][c] = true;                              //@ start
      let size = 1;                                     //@ start
      const waiting = [[r, c]];                         //@ start
      while (waiting.length > 0) {
        const [y, x] = waiting.pop();                   //@ take
        for (const [ny, nx] of [[y - 1, x], [y, x + 1], [y + 1, x], [y, x - 1]]) {
          if (ny < 0 || ny === rows || nx < 0 || nx === cols) continue;
          if (bay[ny][nx] === "#" && !marked[ny][nx]) {
            marked[ny][nx] = true;                      //@ count
            size++;                                     //@ count
            waiting.push([ny, nx]);                     //@ count
          }
        }
      }
      best = Math.max(best, size);                      //@ best
    }
  }
  return best;                                          //@ done
}
` } }],
}
