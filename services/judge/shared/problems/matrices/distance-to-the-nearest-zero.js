// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (n, from = 0) => Array.from({ length: n }, (_, i) => from + i)
export default {
  level: 'medium',
  sections: ['dp-grids'],
  call: {
    name: 'cableLengths',
    takes: { hall: { type: 'string[]', label: 'Rows of the hall', least: 1, upTo: 150, most: 6 } },
    gives: 'int[][]',
    valid({ hall }) {
      if (!hall[0].length || hall.some((row) => row.length !== hall[0].length)) return 'Hall: all rows need the same number of squares, at least one.'
      if (hall[0].length > 150) return 'Hall: at most 150 squares in a row.'
      if (hall.some((row) => /[^01]/.test(row))) return 'Hall: use 0 for a socket and 1 for a desk.'
      if (!hall.join('').includes('0')) return 'Hall: there has to be at least one socket, a 0.'
    },
  },
  examples: [
    { in: { hall: ['1101', '1111', '1111', '0111'] }, out: [[2, 1, 0, 1], [2, 2, 1, 2], [1, 2, 2, 3], [0, 1, 2, 3]], why: 'The desk in row 1, column 1 is 1 row and 1 column away from the socket at the top, so it needs 2. To the socket at the lower left it would be 2 + 1 = 3.' },
    { in: { hall: ['111', '101', '111'] }, out: [[2, 1, 2], [1, 0, 1], [2, 1, 2]], why: 'The desks at the corners touch the socket square only at a point. Their cable goes around the corner and needs 2.' },
    { in: { hall: ['11101'] }, out: [[3, 2, 1, 0, 1]], why: 'In a single row only the columns count.' },
  ],
  cases: [
    { name: 'Only a socket', in: { hall: ['0'] } },
    { name: 'Only sockets', in: { hall: ['000', '000'] } },
    { name: 'Socket at the lower right', in: { hall: ['1111', '1111', '1110'] } },
    { name: 'Socket at the upper right', in: { hall: ['11110', '11111', '11111'] } },
    { name: 'Socket at the lower left', in: { hall: ['1111', '1111', '1111', '0111'] } },
    { name: 'Sockets in two corners', in: { hall: ['01111', '11111', '11110'] } },
    { name: 'A single column', in: { hall: ['1', '1', '0', '1', '1', '1', '0'] } },
    { name: 'A desk between four sockets', in: { hall: ['101', '010', '101'] } },
    { name: 'A long way around both corners', in: { hall: ['111111', '111111', '110111', '111111', '111110'] } },
    { name: 'Sockets along the upper edge', in: { hall: ['0000', '1111', '1111'] } },
  ],
  large: [40, 150],
  random(r, n) {
    const rows = n ?? r.int(1, 5), cols = n ?? r.int(2, 6), full = r.pick(n ? [0.002, 0.02, 0.2] : [0.08, 0.15, 0.3]), y = r.int(0, rows - 1), x = r.int(0, cols - 1)
    return { hall: r.list(rows, (a) => r.list(cols, (b) => ((a === y && b === x) || r.chance(full) ? '0' : '1')).join('')) }
  },
  worst: (n) => ({ hall: range(n).map((r) => (r < n / 2 ? '1' : '0').repeat(n)) }),
  approaches: [{ code: { js: `
function cableLengths(hall) {
  const rows = hall.length, cols = hall[0].length;
  const far = rows + cols;               // longer than any cable
  const out = hall.map((row) => [...row].map((x) => (x === "0" ? 0 : far)));   //@ begin
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (r > 0) out[r][c] = Math.min(out[r][c], out[r - 1][c] + 1);   //@ down
      if (c > 0) out[r][c] = Math.min(out[r][c], out[r][c - 1] + 1);   //@ down
    }
  }
  for (let r = rows - 1; r >= 0; r--) {
    for (let c = cols - 1; c >= 0; c--) {
      if (r + 1 < rows) out[r][c] = Math.min(out[r][c], out[r + 1][c] + 1);   //@ up
      if (c + 1 < cols) out[r][c] = Math.min(out[r][c], out[r][c + 1] + 1);   //@ up
    }
  }
  return out;                                                       //@ end
}
` } }],
}
