// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'easy',
  sections: ['shortest-paths', 'matrices'],
  call: {
    name: 'fewestMinutes',
    takes: { minutes: { type: 'int[][]', label: 'Minutes for each field', min: 0, max: 100, least: 1, upTo: 300, most: 5 } },
    gives: 'int',
    valid({ minutes }) {
      if (!minutes[0].length || minutes.some((row) => row.length !== minutes[0].length)) return 'Minutes for each field: all rows need the same number of fields, at least one.'
      if (minutes[0].length > 300) return 'Minutes for each field: at most 300 fields in a row.'
    },
  },
  examples: [
    { in: { minutes: [[5, 6, 3], [2, 5, 1], [2, 8, 7]] }, out: 20, why: '5 + 2 + 5 + 1 + 7 = 20. Below the first 2 there is a second one, but after it the mole has to dig through the 8.' },
    { in: { minutes: [[1, 9, 1, 2, 1], [2, 8, 1, 9, 1], [1, 1, 3, 9, 2]] }, out: 17, why: 'Along the top and down at the end: 1 + 9 + 1 + 2 + 1 + 1 + 2. Down, right and up again would take 16, but the mole never digs upwards.' },
    { in: { minutes: [[4, 0, 6]] }, out: 10, why: 'There is only one row, so there is only one way: 4 + 0 + 6.' },
  ],
  cases: [
    { name: 'Only one field', in: { minutes: [[5]] } },
    { name: 'One column', in: { minutes: [[2], [9], [4], [1]] } },
    { name: 'All fields alike', in: { minutes: [[2, 2, 2, 2], [2, 2, 2, 2]] } },
    { name: 'An old tunnel all the way', in: { minutes: [[0, 7, 3], [0, 0, 6], [8, 0, 0]] } },
    { name: 'Hard soil at the end of an easy start', in: { minutes: [[1, 1, 1], [4, 9, 9], [4, 4, 2]] } },
    { name: 'Easier with a turn to the left', in: { minutes: [[1, 1, 2], [9, 8, 1], [2, 1, 1], [1, 9, 9], [1, 2, 1]] } },
    { name: 'Easier with a turn upwards', in: { minutes: [[1, 20, 1, 1, 1], [1, 20, 1, 20, 1], [1, 1, 1, 20, 1]] } },
    { name: 'Best along the lower edge', in: { minutes: [[3, 5, 8, 9], [1, 7, 6, 8], [2, 1, 3, 2]] } },
    { name: 'Two rows, change in the middle', in: { minutes: [[1, 2, 9, 9], [8, 8, 3, 1]] } },
  ],
  large: [60, 300],
  random(r, n) {
    const rows = n ?? r.int(1, 4), cols = n ? n - r.int(0, 4) : r.int(1, 5), most = n ? 100 : r.pick([4, 9, 20])
    return { minutes: r.list(rows, () => r.ints(cols, 0, most)) }
  },
  worst: (n) => ({ minutes: upTo(n).map((r) => upTo(n).map((c) => (r * 31 + c * 17 + r * c) % 101)) }),
  approaches: [{ code: { js: `
function fewestMinutes(minutes) {
  const rows = minutes.length, cols = minutes[0].length;
  const best = minutes.map((row) => row.map(() => 0));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let before;
      if (r === 0 && c === 0) before = 0;        //@ start
      else if (r === 0) before = best[r][c - 1];   //@ left
      else if (c === 0) before = best[r - 1][c];   //@ above
      else before = Math.min(best[r - 1][c], best[r][c - 1]);   //@ both
      best[r][c] = before + minutes[r][c]; //@ write
    }
  }
  return best[rows - 1][cols - 1];               //@ end
}
` } }],
}
