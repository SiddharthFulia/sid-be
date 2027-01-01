// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'nextSpring',
    takes: { meadow: { type: 'int[][]', label: 'Meadow, row by row', min: 0, max: 1, least: 1, upTo: 200, most: 6 } },
    gives: 'int[][]',
    valid({ meadow }) {
      if (!meadow[0].length || meadow.some((row) => row.length !== meadow[0].length)) return 'Meadow: all rows need the same number of plots, at least one.'
      if (meadow[0].length > 200) return 'Meadow: at most 200 plots in a row.'
    },
  },
  examples: [
    { in: { meadow: [[0, 0, 1, 1, 0], [1, 1, 0, 1, 0], [0, 1, 1, 0, 0], [1, 0, 0, 0, 1]] }, out: [[0, 1, 1, 1, 0], [1, 0, 0, 1, 0], [0, 0, 1, 1, 0], [0, 1, 0, 0, 0]], why: 'The daisy at the lower right stands alone and dies. The one in row 1, column 1 has four around it and dies too. In row 0, column 1 a new one grows, because three neighbours have one.' },
    { in: { meadow: [[1, 1], [1, 0]] }, out: [[1, 1], [1, 1]], why: 'Each daisy sees two others and lives on. The empty plot sees three, so a new one grows there.' },
    { in: { meadow: [[1, 0, 1]] }, out: [[0, 0, 0]], why: 'Both daisies have none around them. The plot between them sees only two, and that is not enough for a new one.' },
  ],
  cases: [
    { name: 'One daisy alone', in: { meadow: [[1]] } },
    { name: 'An empty meadow', in: { meadow: [[0, 0, 0], [0, 0, 0]] } },
    { name: 'Daisies everywhere', in: { meadow: [[1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1]] } },
    { name: 'A block that never changes', in: { meadow: [[0, 0, 0, 0], [0, 1, 1, 0], [0, 1, 1, 0], [0, 0, 0, 0]] } },
    { name: 'Three in a row, away from the edge', in: { meadow: [[0, 0, 0], [0, 0, 0], [1, 1, 1], [0, 0, 0], [0, 0, 0]] } },
    { name: 'Neighbours only at the corners', in: { meadow: [[1, 0, 1], [0, 1, 0], [1, 0, 1]] } },
    { name: 'Opposite edges are not neighbours', in: { meadow: [[1, 0, 0, 1], [1, 0, 0, 1], [0, 0, 0, 0], [1, 0, 0, 1]] } },
    { name: 'A single column', in: { meadow: [[1], [1], [1], [0], [1]] } },
  ],
  large: [60, 200],
  random(r, n) {
    const rows = n ?? r.int(2, 5), cols = n ?? r.int(2, 6), full = r.pick([0.3, 0.45, 0.6])
    return { meadow: r.list(rows, () => r.list(cols, () => (r.chance(full) ? 1 : 0))) }
  },
  worst: (n) => ({ meadow: range(0, n).map((r) => range(0, n).map((c) => ((r * r + c * 3) % 5 < 2 ? 1 : 0))) }),
  approaches: [{ code: { js: `
function nextSpring(meadow) {
  const rows = meadow.length, cols = meadow[0].length;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let count = -meadow[r][c];
      for (let y = Math.max(r - 1, 0); y < Math.min(r + 2, rows); y++) {
        for (let x = Math.max(c - 1, 0); x < Math.min(c + 2, cols); x++) {
          count += meadow[y][x] % 2;                    //@ count
        }
      }
      if (count === 3 || (count === 2 && meadow[r][c] === 1)) {
        meadow[r][c] += 2;                              //@ note
      }
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      meadow[r][c] = meadow[r][c] >= 2 ? 1 : 0;         //@ clean
    }
  }
  return meadow;                                        //@ done
}
` } }],
}
