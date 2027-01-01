// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const full = (k) => range(0, k * k).map((r) => range(0, k * k).map((c) => ((k * (r % k) + Math.floor(r / k) + c) % (k * k)) + 1))
const near = (n) => Math.max(2, Math.round(Math.sqrt(n)))
function mixed(r, k) {
  const cells = full(k), digits = r.shuffle(range(1, k * k + 1))
  const order = () => r.shuffle(range(0, k)).flatMap((b) => r.shuffle(range(b * k, b * k + k)))
  const rows = order(), cols = order()
  return rows.map((y) => cols.map((x) => digits[cells[y][x] - 1]))
}
export default {
  level: 'medium',
  sections: ['matrices'],
  call: {
    name: 'keepsTheRules',
    takes: { board: { type: 'int[][]', label: 'Rows of the board', min: 0, max: 100, least: 4, upTo: 100, most: 4 } },
    gives: 'bool',
    valid({ board }) {
      const n = board.length
      if (!Number.isInteger(Math.sqrt(n))) return 'Rows of the board: the number of rows has to be a square, such as 4, 9 or 16.'
      if (board.some((row) => row.length !== n)) return `Rows of the board: each row needs ${n} numbers.`
      if (board.some((row) => row.some((x) => x > n))) return `Rows of the board: no number may be larger than ${n}.`
    },
  },
  examples: [
    { in: { board: [[1, 0, 0, 4], [0, 4, 1, 0], [3, 0, 4, 0], [0, 3, 0, 1]] }, out: false, why: 'The two 3s stand in different rows and different columns, but in the same box, the one at the bottom left.' },
    { in: { board: [[2, 0, 0, 3], [0, 3, 2, 0], [0, 2, 0, 0], [3, 0, 0, 2]] }, out: true, why: 'There are four 2s and three 3s. No two equal ones share a row, a column or a box, and the empty cells do not count.' },
    { in: { board: [[1, 2, 3, 0], [0, 0, 0, 4], [0, 0, 0, 0], [0, 0, 0, 0]] }, out: true, why: 'The last cell of row 0 would need a 4, and its column has one already. So this board can never be finished, but no rule is broken yet.' },
    { in: { board: [[4, 0, 0, 0], [0, 0, 3, 0], [1, 0, 2, 0], [4, 3, 0, 0]] }, out: false, why: 'Column 0 holds a 4 at the top and another one at the bottom.' },
  ],
  cases: [
    { name: 'Empty board', in: { board: [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]] } },
    { name: 'Full and right', in: { board: [[1, 2, 3, 4], [3, 4, 1, 2], [2, 1, 4, 3], [4, 3, 2, 1]] } },
    { name: 'Twice at the ends of a row', in: { board: [[0, 0, 0, 0], [2, 0, 0, 2], [0, 0, 0, 0], [0, 0, 0, 0]] } },
    { name: 'Twice in the last box only', in: { board: [[0, 1, 0, 0], [0, 0, 0, 0], [0, 0, 0, 1], [0, 0, 1, 0]] } },
    { name: 'Rows and columns right, boxes not', in: { board: [[1, 2, 3, 4], [2, 3, 4, 1], [3, 4, 1, 2], [4, 1, 2, 3]] } },
    { name: 'Two equal ones that touch at a corner', in: { board: [[0, 0, 0, 0], [0, 3, 0, 0], [0, 0, 3, 0], [0, 0, 0, 0]] } },
    { name: 'Side 9, top and bottom of a column', in: { board: [[0, 0, 0, 0, 0, 0, 0, 6, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 6, 0]] } },
    { name: 'Side 9, no rule broken', in: { board: [[5, 0, 0, 0, 1, 0, 0, 0, 8], [0, 8, 0, 6, 0, 0, 2, 0, 0], [0, 0, 1, 0, 0, 8, 0, 5, 0], [0, 5, 0, 0, 8, 0, 0, 0, 1], [9, 0, 0, 3, 0, 5, 0, 0, 2], [8, 0, 0, 0, 2, 0, 0, 9, 0], [0, 2, 0, 8, 0, 0, 5, 0, 0], [0, 0, 8, 0, 5, 0, 0, 1, 0], [1, 0, 0, 0, 0, 2, 8, 0, 6]] } },
    { name: 'Side 9, twice in the middle box', in: { board: [[0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 7, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 7, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 7, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 7, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0]] } },
  ],
  large: [25, 100],
  random(r, n = 4) {
    const k = near(n), side = k * k, board = mixed(r, k), empty = r.pick([0.15, 0.4, 0.65])
    for (const row of board) for (const c of range(0, side)) if (r.chance(empty)) row[c] = 0
    const y = r.int(0, side - 1), x = r.int(0, side - 1), what = r.int(0, 3)
    if (what === 0) board[y][x] = r.int(1, side)
    if (what === 1) {
      // the same number in the opposite corner of the box, and nowhere else in the two rows and columns
      const y2 = y - (y % k) + ((y + 1) % k), x2 = x - (x % k) + ((x + 1) % k), number = r.int(1, side)
      for (const i of range(0, side)) for (const [a, b] of [[y, i], [y2, i], [i, x], [i, x2]]) if (board[a][b] === number) board[a][b] = 0
      board[y][x] = board[y2][x2] = number
    }
    return { board }
  },
  worst: (n) => ({ board: full(near(n)) }),
  approaches: [{ code: { js: `
function keepsTheRules(board) {
  const n = board.length, size = Math.round(Math.sqrt(n));
  const table = () => Array.from({ length: n }, () => Array(n + 1).fill(false));
  const rows = table(), cols = table(), boxes = table();                    //@ begin
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const number = board[r][c];
      if (number === 0) continue;
      const box = Math.floor(r / size) * size + Math.floor(c / size);       //@ number
      if (rows[r][number] || cols[c][number] || boxes[box][number]) {       //@ number
        return false;                                                       //@ broken
      }
      rows[r][number] = cols[c][number] = boxes[box][number] = true;        //@ note
    }
  }
  return true;                                                              //@ fine
}
` } }],
}
