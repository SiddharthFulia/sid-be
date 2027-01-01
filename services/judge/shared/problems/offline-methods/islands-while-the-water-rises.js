// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (q) => 'ABCDEFGH'[q]
const map = (heights, tone = {}) => ({ rows: heights, top: heights[0].map((_, c) => c), left: heights.map((_, r) => r), tone })
export default {
  level: 'medium',
  call: {
    name: 'piecesOfLand',
    takes: {
      heights: { type: 'int[][]', label: 'Heights, row by row', min: 0, max: 1000000, least: 1, upTo: 200, most: 5 },
      levels: { type: 'int[]', label: 'Water levels', min: 0, max: 1000000, least: 1, upTo: 1600, most: 5 },
    },
    gives: 'int[]',
    valid({ heights }) {
      const wide = heights[0].length
      if (!wide) return 'Heights: each row needs at least one square.'
      if (heights.some((row) => row.length !== wide)) return 'Heights: all rows have to be equally long.'
      if (wide > 200) return 'Heights: a row has at most 200 squares.'
    },
  },
  examples: [
    { in: { heights: [[5, 2, 7, 7, 1], [4, 3, 4, 8, 2], [1, 9, 2, 3, 6], [4, 8, 1, 5, 6]], levels: [3, 7, 2, 5] }, out: [4, 2, 1, 3], why: 'At level 2 everything that is left hangs together. At level 3 the two squares of height 3 go under, and four pieces remain. At level 7 only the hills of 8 and 9 look out of the water.' },
    { in: { heights: [[5, 1], [1, 5]], levels: [0, 1, 5] }, out: [1, 2, 0], why: 'At level 1 two squares are left that touch only at a corner, so they are two pieces. At level 5 all land is gone.' },
  ],
  cases: [
    { name: 'A single square', in: { heights: [[4]], levels: [3, 4, 0, 5] } },
    { name: 'A plain', in: { heights: [[2, 2, 2], [2, 2, 2]], levels: [2, 1, 3] } },
    { name: 'A ring around a pond', in: { heights: [[5, 5, 5], [5, 1, 5], [5, 5, 5]], levels: [3, 0, 5, 1] } },
    { name: 'A chessboard', in: { heights: [[9, 1, 9], [1, 9, 1], [9, 1, 9]], levels: [1, 0, 9, 5] } },
    { name: 'One row', in: { heights: [[3, 1, 4, 1, 5, 9, 2, 6]], levels: [0, 1, 2, 3, 4, 5, 6, 9] } },
    { name: 'One column', in: { heights: [[2], [7], [1], [8], [2], [8]], levels: [7, 1, 2, 0] } },
    { name: 'A square that joins four pieces', in: { heights: [[1, 8, 1], [7, 3, 6], [1, 9, 1]], levels: [3, 2, 6, 0] } },
    { name: 'The same level twice', in: { heights: [[4, 2, 4], [2, 2, 3]], levels: [2, 3, 2, 1, 3] } },
    { name: 'The largest heights', in: { heights: [[1000000, 0, 999999]], levels: [1000000, 999999, 999998, 0] } },
    { name: 'A single level, just as high', in: { heights: [[3]], levels: [3] } },
  ],
  large: [40, 200],
  random(r, n) {
    const rows = n ?? r.int(1, 4), cols = n ?? r.int(1, 5), top = n ? r.pick([1000, 1000000]) : r.pick([4, 9])
    return { heights: r.list(rows, () => r.ints(cols, 0, top)), levels: r.ints(n ? 8 * n : r.int(1, 5), 0, top) }
  },
  worst: (n) => {
    const side = Math.round(Math.sqrt(n))
    return { heights: range(0, side).map((r) => range(0, side).map((c) => 100 + ((r * 7919 + c * 104729) % 9973))), levels: range(0, n).map((q) => (q * 37) % 1000) }
  },
  approaches: [{ code: { js: `
function piecesOfLand(heights, levels) {
  const rows = heights.length, cols = heights[0].length, flat = heights.flat();
  const speaker = Array(flat.length).fill(-1);
  function find(x) {
    while (speaker[x] !== x) {
      speaker[x] = speaker[speaker[x]];
      x = speaker[x];
    }
    return x;
  }

  const cells = flat.map((_, i) => i).sort((a, b) => flat[b] - flat[a]);   //@ sort
  const order = levels.map((_, q) => q).sort((a, b) => levels[b] - levels[a]);   //@ sort
  const answer = Array(levels.length).fill(0);
  let next = 0, pieces = 0;
  for (const q of order) {
    while (next < cells.length && flat[cells[next]] > levels[q]) {
      const cell = cells[next++], r = Math.floor(cell / cols), c = cell % cols;
      speaker[cell] = cell;                        //@ rise
      pieces++;                                    //@ rise
      for (const [y, x] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
        const other = y * cols + x;
        if (y < 0 || y === rows || x < 0 || x === cols || speaker[other] < 0) continue;
        const top = find(other);
        if (top !== cell) {
          speaker[top] = cell;                     //@ join
          pieces--;                                //@ join
        }
      }
    }
    answer[q] = pieces;                            //@ save
  }
  return answer;                                   //@ end
}
` } }],
}
