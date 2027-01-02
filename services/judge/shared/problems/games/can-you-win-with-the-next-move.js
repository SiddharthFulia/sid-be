// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const rival = (mark) => (mark === 'X' ? 'O' : 'X')
const linesAt = (n, r, c) => [
  { name: `row ${r}`, cells: upTo(n).map((i) => [r, i]) }, { name: `column ${c}`, cells: upTo(n).map((i) => [i, c]) },
  ...(r === c ? [{ name: 'the falling diagonal', cells: upTo(n).map((i) => [i, i]) }] : []),
  ...(r + c === n - 1 ? [{ name: 'the rising diagonal', cells: upTo(n).map((i) => [i, n - 1 - i]) }] : []),
]
const filled = (board, mark, r, c) => linesAt(board.length, r, c).find((line) => line.cells.every(([i, j]) => (i === r && j === c) || board[i][j] === mark))
const fieldsOf = (board) => board.flatMap((_, r) => board.map((_, c) => [r, c]))
const count = (board, mark) => fieldsOf(board).filter(([r, c]) => board[r][c] === mark).length
function boardWith(r, n, player, lines, share) {
  for (;;) {
    const f = upTo(n).map(() => Array(n).fill('.')), keep = new Set()
    // New lines in every round: some do not go together, and then no marks would help
    for (const { mark, line, hole } of lines()) {
      const cells = line === 'falling' ? upTo(n).map((i) => [i, i]) : line === 'rising' ? upTo(n).map((i) => [i, n - 1 - i]) : upTo(n).map((i) => (line[0] === 'row' ? [line[1], i] : [i, line[1]]))
      cells.forEach(([i, j], k) => { if (k === hole) { keep.add(i * n + j); f[i][j] = '.' } else if (f[i][j] === '.' && !keep.has(i * n + j)) f[i][j] = mark })
    }
    const have = { X: count(f, 'X'), O: count(f, 'O') }, each = Math.max(have.X, have.O, Math.floor((n * n * share) / 2)), want = { [player]: each, [rival(player)]: each + r.int(0, 1) }
    for (const i of r.shuffle(upTo(n * n))) {
      const a = Math.floor(i / n), b = i % n, mark = want.X - have.X > want.O - have.O ? 'X' : 'O'
      if (f[a][b] !== '.' || keep.has(i) || have[mark] >= want[mark] || filled(f, mark, a, b)) continue
      f[a][b] = mark
      have[mark]++
    }
    const gap = have[rival(player)] - have[player]
    if ((gap === 0 || gap === 1) && have.X + have.O < n * n && !fieldsOf(f).some(([a, b]) => f[a][b] !== '.' && filled(f, f[a][b], a, b))) return { board: f.map((row) => row.join('')), player }
  }
}
const someLine = (r, n, mark) => ({ mark, line: r.pick([['row', r.int(0, n - 1)], ['column', r.int(0, n - 1)], 'falling', 'rising']), hole: r.int(0, n - 1) })
export default {
  level: 'easy',
  sections: ['matrices'],
  call: {
    name: 'nextMove',
    takes: {
      board: { type: 'string[]', label: 'Rows of the board', letters: 'XO.', lettersSay: 'only X, O and the dot', least: 3, upTo: 20, most: 5 },
      player: { type: 'char', label: 'Whose turn it is', letters: 'XO', lettersSay: 'X or O' },
    },
    gives: 'int[]',
    valid({ board, player }) {
      if (board.some((row) => row.length !== board.length)) return 'The board needs as many columns as rows.'
      const gap = count(board, rival(player)) - count(board, player)
      if (gap !== 0 && gap !== 1) return 'The players take turns. So the one to move has as many marks as the other one, or one fewer.'
      if (!board.some((row) => row.includes('.'))) return 'At least one field has to be free.'
      if (fieldsOf(board).some(([r, c]) => board[r][c] !== '.' && filled(board, board[r][c], r, c))) return 'Somebody has a full line already, so the game is over.'
    },
  },
  examples: [
    { in: { board: ['X.X', 'X..', 'OO.'], player: 'O' }, out: [2, 2], why: 'O fills row 2 and wins. That X threatens to win at row 0, column 1 does not matter any more.' },
    { in: { board: ['XO.X', 'OX.O', '....', 'O.XX'], player: 'O' }, out: [2, 2], why: 'O cannot win at once. X would fill the diagonal from the top left with row 2, column 2, so O has to take this field.' },
    { in: { board: ['XO.', '...', '..O'], player: 'X' }, out: [], why: 'Row 0 has two marks and a free field, but they are not the same marks. No line is one step from being full.' },
  ],
  hidden: [
    { name: 'Both could win', in: { board: ['OX.', '.X.', 'O..'], player: 'X' }, breaks: 'Stopping the other one first. Whoever can win at once does not need to block.', catches: ['Blocks before it looks for a win', 'Takes the first field that does either'] },
    { name: 'The win stands above the danger', in: { board: ['O.O', '...', 'X.X'], player: 'O' }, breaks: 'Asking about the danger first. It only goes unnoticed if nobody can win at once.', catches: ['Blocks before it looks for a win'] },
    { name: 'Two ways to win', in: { board: ['O..', 'OOX', 'X.X'], player: 'X' }, breaks: 'Going through all rows first and then through the columns. The field that is further up belongs to a column.', catches: ['Goes line by line instead of field by field'] },
    { name: 'Two dangers at once', in: { board: ['OO..', '.O.X', '..OX', 'X.XX'], player: 'O' }, breaks: 'Naming any of several fields. X could win at two places, and O can block only one: the one further up.', catches: ['Goes line by line instead of field by field'] },
    { name: 'The rising diagonal', in: { board: ['.X.O', '.XO.', '....', 'O..X'], player: 'O' }, breaks: 'Looking at rows and columns only, or only at the diagonal from the top left.', catches: ['Forgets the two diagonals'] },
    { name: 'One mark of the other in the line', in: { board: ['XXO', '...', '.O.'], player: 'X' }, breaks: 'Counting two marks of X and being content. The third field of this row is taken.', catches: ['Takes a field that is not free'] },
    { name: 'Two marks on a larger board', in: { board: ['X..X', '.O..', '..O.', '....'], player: 'X' }, breaks: 'Writing a fixed 2 into the code. With four columns three marks of one kind are needed.', catches: ['Thinks two marks are always enough'] },
    { name: 'The last free field', in: { board: ['OXO', 'OXX', 'XO.'], player: 'X' }, breaks: 'Returning the only free field because there is no other. It gives nobody a line, so the list stays empty.', catches: ['Does not ask whose marks they are'] },
    { name: 'Largest board, two ways to win', size: 20, make: (r, n) => boardWith(r, n, 'X', () => [{ mark: 'X', line: ['column', 0], hole: n - 1 }, { mark: 'X', line: ['column', 2], hole: 1 }, { mark: 'O', line: ['column', n - 1], hole: 0 }], 0.7), breaks: 'Mixing up the order: a win at the bottom of column 0, one further up in column 2, and a danger in row 0.', catches: ['Goes line by line instead of field by field', 'Blocks before it looks for a win', 'Takes the first field that does either'] },
    { name: 'Largest board, a danger on a diagonal', size: 20, make: (r, n) => boardWith(r, n, 'O', () => [{ mark: 'X', line: 'rising', hole: n - 3 }], 0.6), breaks: 'Overlooking the one field that stops X. All other lines are far from being full.', catches: ['Forgets the two diagonals', 'Never looks at the danger'] },
    { name: 'Largest board, nearly full', size: 20, make: (r, n) => boardWith(r, n, 'X', () => [], 0.96), breaks: 'Believing that a line with one free field must be good for somebody. Here the marks are mixed.', catches: ['Does not ask whose marks they are'] },
    { name: 'Largest board by chance', size: 20, make: 'random', breaks: 'Reading beyond the edge, or mixing up rows and columns. On the small boards that is hard to see.' },
  ],
  random(r, n = r.pick([3, 3, 4])) {
    const lines = () => (n > 3 ? upTo(r.int(n > 4 ? 1 : 0, 2)).map(() => someLine(r, n, r.pick(['X', 'O']))) : [])
    return boardWith(r, n, r.pick(['X', 'O']), lines, n > 4 ? 0.6 : r.pick([0.3, 0.5, 0.7]))
  },
  worst: (n) => ({ board: upTo(n).map(() => '.'.repeat(n)), player: 'X' }),
  approaches: [{ code: { js: `
function nextMove(board, player) {
  const n = board.length;
  for (const mark of [player, player === 'X' ? 'O' : 'X']) {
    const rows = Array(n).fill(0), columns = Array(n).fill(0);
    let falling = 0, rising = 0;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (board[r][c] !== mark) continue;          //@ count
        rows[r]++;                                   //@ count
        columns[c]++;                                //@ count
        if (r === c) falling++;                      //@ count
        if (r + c === n - 1) rising++;               //@ count
      }
    }
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (board[r][c] === '.' && (                 //@ look
          rows[r] === n - 1 || columns[c] === n - 1
          || (r === c && falling === n - 1)
          || (r + c === n - 1 && rising === n - 1))) {
          return [r, c];                             //@ found
        }
      }
    }
  }
  return [];                                         //@ none
}
` } }],
}
