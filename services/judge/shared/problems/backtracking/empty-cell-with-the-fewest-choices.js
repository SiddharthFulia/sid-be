// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n, from = 0) => Array.from({ length: n }, (_, i) => from + i)
const listed = (xs) => (xs.length < 2 ? `${xs}` : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`)
const sideOf = (n) => Math.round(Math.sqrt(n))
const square = (n) => Math.max(2, sideOf(n)) ** 2
const cellsOf = (n) => upTo(n * n).map((i) => [Math.floor(i / n), i % n])
const boxOf = (size, r, c) => Math.floor(r / size) * size + Math.floor(c / size)
const around = (n, r, c) => cellsOf(n).filter(([y, x]) => (y !== r || x !== c) && (y === r || x === c || boxOf(sideOf(n), y, x) === boxOf(sideOf(n), r, c)))
const fitting = (board, r, c) => {
  const seen = new Set(around(board.length, r, c).map(([y, x]) => board[y][x]))
  return upTo(board.length, 1).filter((x) => !seen.has(x))
}
const empty = (n) => upTo(n).map(() => upTo(n).map(() => 0))
function begun(r, n, share) {
  const board = empty(n), order = r.shuffle(cellsOf(n))
  for (const [y, x] of order.slice(1)) {
    const fits = r.chance(share) ? fitting(board, y, x) : []
    if (fits.length) board[y][x] = r.pick(fits)
  }
  return board
}
const fits = (list) => (list.length ? `${listed(list)} ${list.length === 1 ? 'fits' : 'fit'}` : 'nothing fits')
export default {
  level: 'easy',
  sections: ['matrices', 'hashing'],
  call: {
    name: 'nextCell',
    takes: { board: { type: 'int[][]', label: 'Rows of the board', min: 0, max: 25, least: 4, upTo: 25, most: 4 } },
    gives: 'int[]',
    valid({ board }) {
      const n = board.length, size = sideOf(n)
      if (size * size !== n) return 'Rows of the board: the number of rows has to be 4, 9, 16 or 25.'
      if (board.some((row) => row.length !== n)) return `Rows of the board: each row needs ${n} numbers.`
      if (board.some((row) => row.some((x) => x > n))) return `Rows of the board: no number may be larger than ${n}.`
      if (board.every((row) => row.every((x) => x))) return 'Rows of the board: at least one cell has to be empty, so write a 0 there.'
      const twice = cellsOf(n).find(([r, c]) => board[r][c] && around(n, r, c).some(([y, x]) => board[y][x] === board[r][c]))
      if (twice) return `Rows of the board: the ${board[twice[0]][twice[1]]} in row ${twice[0]}, column ${twice[1]} stands twice in a row, a column or a box.`
    },
  },
  examples: [
    { in: { board: [[0, 0, 2, 0], [0, 0, 0, 3], [3, 0, 1, 0], [0, 1, 0, 0]] }, out: [1, 2, 4], why: 'In row 1, column 2 only the 4 fits: the row has a 3, the column a 2 and a 1. In all other empty cells two or more numbers fit.' },
    { in: { board: [[0, 0, 0, 0], [0, 0, 2, 0], [0, 0, 0, 0], [3, 0, 1, 0]] }, out: [0, 2, 3, 4], why: 'No cell has fewer than two numbers, and six cells have exactly two. The first of them is in row 0, column 2.' },
    { in: { board: [[0, 4, 1, 2], [0, 0, 4, 3], [2, 3, 0, 0], [4, 0, 3, 0]] }, out: [2, 2], why: 'In row 2, column 2 nothing fits: 2 and 3 stand in the row, 1, 4 and 3 in the column. Nobody can finish this board, and this cell shows it.' },
  ],
  hidden: [
    { name: 'One empty cell', in: { board: [[2, 4, 1, 3], [1, 3, 4, 2], [4, 2, 3, 1], [3, 1, 2, 0]] }, breaks: 'Ending the loops one row or one column too early. The only empty cell is the very last one.' },
    { name: 'Nothing written yet', in: { board: [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]] }, breaks: 'Taking a later cell although the first one is just as good. Here all sixteen have four numbers.', catches: ['Takes the last of equal cells'] },
    { name: 'A single number, then none', in: { board: [[0, 0, 3, 0], [1, 0, 0, 0], [0, 2, 0, 0], [4, 3, 0, 2]] }, breaks: 'Being content with the first cell that has one number left. Further down there is a cell where nothing fits.', catches: ['Stops at the first cell with one number', 'Leaves out cells where nothing fits'] },
    { name: 'Nothing fits in the very first cell', in: { board: [[0, 2, 3, 4], [0, 0, 0, 0], [1, 0, 0, 0], [0, 0, 0, 0]] }, breaks: 'Skipping a cell without numbers, or treating “no number” as “no cell found yet”. The corner at the top left is the answer.', catches: ['Leaves out cells where nothing fits'] },
    { name: 'The box has the last word', in: { board: [[0, 0, 0, 0], [1, 3, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]] }, breaks: 'Looking at rows and columns only. In row 0 the box rules out a number that neither the row nor the column has.', catches: ['Forgets the boxes'] },
    { name: 'Two boxes side by side', in: { board: [[0, 0, 0, 0], [0, 0, 0, 0], [1, 2, 0, 0], [0, 3, 0, 0]] }, breaks: 'Numbering a box by row part plus column part. Then the box at the top right and the one at the bottom left are the same.', catches: ['Gives two boxes the same number'] },
    { name: 'Seen twice, counted twice', in: { board: [[1, 0, 0, 0], [0, 0, 0, 0], [0, 0, 1, 2], [0, 0, 0, 0]] }, breaks: 'Adding up how many numbers the row, the column and the box have. One number can stand in two of them.', catches: ['Counts a number twice'] },
    { name: 'Nine rows', size: 9, make: (r, n) => ({ board: begun(r, square(n), 0.45) }), breaks: 'A fixed side of 2 for the boxes. With nine rows each box has 3 by 3 cells.' },
    { name: 'Sixteen rows, just begun', size: 16, make: (r, n) => ({ board: begun(r, square(n), 0.12) }), breaks: 'Sorting the numbers as texts. Then 10 comes before 2.', catches: ['Sorts the numbers as texts'] },
    { name: 'Twenty-five empty rows', size: 25, make: (r, n) => ({ board: empty(square(n)) }), breaks: 'Giving the numbers in any other order than from small to large. All 25 fit, and the first cell wins.', catches: ['Sorts the numbers as texts', 'Takes the last of equal cells'] },
    { name: 'Twenty-five rows, a few numbers', size: 25, make: (r, n) => ({ board: begun(r, square(n), 0.15) }), breaks: 'Mixing up the boxes. Each has 5 by 5 cells here, and 25 boxes need 25 different numbers.', catches: ['Gives two boxes the same number', 'Sorts the numbers as texts'] },
    { name: 'Twenty-five rows, half full', size: 25, make: (r, n) => ({ board: begun(r, square(n), 0.55) }), breaks: 'Leaving out a cell without any number. On a board that was filled by chance there are many, and the first of them is asked for.', catches: ['Leaves out cells where nothing fits'] },
  ],
  random: (r, n = 4) => ({ board: begun(r, square(n), r.pick([0.2, 0.4, 0.6, 0.9])) }),
  worst: (n) => ({ board: empty(square(n)) }),
  approaches: [{ code: { js: `
function nextCell(board) {
  const n = board.length, size = Math.round(Math.sqrt(n));
  const box = (r, c) => Math.floor(r / size) * size + Math.floor(c / size);
  const ones = (bits) => {
    let count = 0;
    for (; bits; bits &= bits - 1) count++;
    return count;
  };
  const rows = new Array(n).fill(0), cols = new Array(n).fill(0);   //@ begin
  const boxes = new Array(n).fill(0);                     //@ begin
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!board[r][c]) continue;
      const bit = 1 << board[r][c];
      rows[r] |= bit;                                     //@ note
      cols[c] |= bit;                                     //@ note
      boxes[box(r, c)] |= bit;                            //@ note
    }
  }
  let fewest = n + 1, best = null, free = 0;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (board[r][c]) continue;
      const noted = rows[r] | cols[c] | boxes[box(r, c)];
      const count = n - ones(noted);                      //@ look
      if (count < fewest) {                               //@ look
        fewest = count;                                   //@ better
        best = [r, c];                                    //@ better
        free = ~noted;                                    //@ better
      }
    }
  }
  for (let x = 1; x <= n; x++) if (free >> x & 1) best.push(x);
  return best;                                            //@ end
}
` } }],
}
