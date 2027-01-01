// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['dp-grids'],
  call: {
    name: 'bestRent',
    takes: { gain: { type: 'int[][]', label: 'Gain of each square, row by row', min: -99, max: 99, least: 1, upTo: 120, most: 5 } },
    gives: 'int',
    valid({ gain }) {
      if (!gain[0].length || gain.some((row) => row.length !== gain[0].length)) return 'Gain: all rows need the same number of squares, at least one.'
      if (gain[0].length > 120) return 'Gain: at most 120 squares in a row.'
    },
  },
  examples: [
    { in: { gain: [[2, -4, 1, -3, 2], [-3, 5, -1, 4, -6], [1, 3, 4, -2, -5], [-4, -6, 2, 3, 1]] }, out: 13, why: 'Rows 1 and 2, columns 1 to 3: 5 − 1 + 4 + 3 + 4 − 2 = 13. Two squares in it make a loss, but no rectangle without them is worth more.' },
    { in: { gain: [[-4, -2], [-7, -3]] }, out: -2, why: 'Every square makes a loss. The best that can be done is to rent only the one with the smallest loss.' },
    { in: { gain: [[3, 1], [0, 6], [2, 4]] }, out: 16, why: 'No square makes a loss, so the whole wood is rented.' },
  ],
  cases: [
    { name: 'One square with a loss', in: { gain: [[-8]] } },
    { name: 'A single row', in: { gain: [[4, -6, 5, -1, 3]] } },
    { name: 'A single column', in: { gain: [[2], [-5], [7], [1], [-3]] } },
    { name: 'All squares alike and bad', in: { gain: [[-5, -5], [-5, -5]] } },
    { name: 'All zeros', in: { gain: [[0, 0], [0, 0]] } },
    { name: 'One very good square', in: { gain: [[-9, -9, -9], [-9, 99, -9], [-9, -9, -9]] } },
    { name: 'A bad square in the middle', in: { gain: [[6, 6, 6], [6, -20, 6], [6, 6, 6]] } },
    { name: 'The best one is a high column', in: { gain: [[3, -8, 1], [4, -8, 1], [5, -9, -4]] } },
    { name: 'Two good corners far apart', in: { gain: [[9, 1, -7], [1, -9, 1], [-7, 1, 8]] } },
    { name: 'The best one lies at the lower right', in: { gain: [[1, -9, 2, -9], [-9, -9, -9, 3], [2, -9, 7, 6], [-9, 4, 5, -1]] } },
  ],
  large: [20, 120],
  random(r, n) {
    const rows = n ?? r.int(1, 4), wide = n ?? r.int(1, 5), high = n ? 99 : 9
    return { gain: r.list(rows, () => r.ints(wide, -high, high)) }
  },
  worst: (n) => ({ gain: range(0, n).map((r) => range(0, n).map((c) => ((r * 37 + c * 53 + r * c) % 199) - 99)) }),
  approaches: [{ code: { js: `
function bestRent(gain) {
  const rows = gain.length, cols = gain[0].length;
  let best = gain[0][0];                                 //@ begin
  for (let top = 0; top < rows; top++) {
    const totals = Array(cols).fill(0);                  //@ new
    for (let bottom = top; bottom < rows; bottom++) {
      let carry = 0;
      for (let c = 0; c < cols; c++) {
        totals[c] += gain[bottom][c];                    //@ press
        carry = (carry > 0 ? carry : 0) + totals[c];     //@ walk
        if (carry > best) best = carry;                  //@ best
      }
    }
  }
  return best;                                           //@ end
}
` } }],
}
