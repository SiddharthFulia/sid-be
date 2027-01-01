// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'shutPipes',
    takes: { litres: { type: 'int[][]', label: 'Litres, row by row', min: 0, max: 999, least: 1, upTo: 300, most: 6 } },
    gives: 'int[][]',
    valid({ litres }) {
      if (!litres[0].length || litres.some((row) => row.length !== litres[0].length)) return 'Litres: all rows need the same number of plants, at least one.'
      if (litres[0].length > 300) return 'Litres: at most 300 plants in a row.'
    },
  },
  examples: [
    { in: { litres: [[3, 5, 2, 0, 1], [6, 4, 7, 2, 8], [4, 0, 1, 5, 3], [2, 6, 8, 9, 7]] }, out: [[0, 0, 0, 0, 0], [6, 0, 7, 0, 8], [0, 0, 0, 0, 0], [2, 0, 8, 0, 7]], why: 'The zeros stand in row 0, column 3 and in row 2, column 1. So rows 0 and 2 and columns 1 and 3 are shut off. The other six plants keep their water.' },
    { in: { litres: [[9, 4], [1, 2], [0, 5]] }, out: [[0, 4], [0, 2], [0, 0]], why: 'One zero at the bottom left shuts off the first column and the last row.' },
    { in: { litres: [[7, 3, 8], [2, 6, 5]] }, out: [[7, 3, 8], [2, 6, 5]], why: 'There is no zero, so nothing changes.' },
  ],
  cases: [
    { name: 'One plant with water', in: { litres: [[8]] } },
    { name: 'One plant without water', in: { litres: [[0]] } },
    { name: 'A zero in the first row', in: { litres: [[4, 0, 6], [1, 2, 3], [7, 8, 9]] } },
    { name: 'A zero in the first column', in: { litres: [[4, 5, 6], [0, 2, 3], [7, 8, 9]] } },
    { name: 'A zero in the corner', in: { litres: [[0, 5, 6], [1, 2, 3], [7, 8, 9]] } },
    { name: 'Zeros only inside', in: { litres: [[1, 2, 3, 4], [5, 0, 0, 6], [7, 8, 9, 1]] } },
    { name: 'A single row', in: { litres: [[5, 0, 5, 5]] } },
    { name: 'A single column', in: { litres: [[5], [5], [0]] } },
    { name: 'Two zeros in the same row', in: { litres: [[9, 9, 9, 9], [0, 9, 0, 9], [9, 9, 9, 999]] } },
    { name: 'All zeros', in: { litres: [[0, 0], [0, 0]] } },
  ],
  large: [100, 300],
  random(r, n) {
    const rows = n ?? r.int(1, 4), cols = n ?? r.int(1, 5), leak = n ? 1 / (2 * n) : 0.14
    return { litres: r.list(rows, () => r.list(cols, () => (r.chance(leak) ? 0 : n ? r.int(1, 999) : r.int(1, 9)))) }
  },
  worst: (n) => ({ litres: range(0, n).map((r) => range(0, n).map((c) => (r < n / 2 && c < n / 2 ? 0 : 1 + ((r * 7 + c) % 99)))) }),
  approaches: [{ code: { js: `
function shutPipes(litres) {
  const rows = litres.length, cols = litres[0].length;
  const rowLeaks = litres[0].includes(0);               //@ own
  const colLeaks = litres.some((row) => row[0] === 0);  //@ own

  for (let r = 1; r < rows; r++) {
    for (let c = 1; c < cols; c++) {
      if (litres[r][c] === 0) {                         //@ look
        litres[r][0] = litres[0][c] = 0;                //@ note
      }
    }
  }
  for (let r = 1; r < rows; r++) {
    for (let c = 1; c < cols; c++) {
      if (litres[r][0] === 0 || litres[0][c] === 0) litres[r][c] = 0;   //@ write zero
    }
  }

  if (rowLeaks) litres[0].fill(0);                      //@ row zero-row
  if (colLeaks) for (const row of litres) row[0] = 0;   //@ column zero-column
  return litres;                                        //@ done
}
` } }],
}
