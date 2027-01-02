// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]
const linesOf = (board, mark) => LINES.filter((line) => line.every((i) => board[i] === mark))
const put = (board, i, mark) => board.slice(0, i) + mark + board.slice(i + 1)
let kept
const levels = () => {
  if (kept) return kept
  kept = [['.........']]
  for (let turn = 0; turn < 9; turn++) {
    const next = new Set()
    for (const board of kept[turn]) if (!linesOf(board, 'XO'[1 - (turn % 2)]).length) for (const i of upTo(9)) if (board[i] === '.') next.add(put(board, i, 'XO'[turn % 2]))
    kept.push([...next])
  }
  return kept
}
const numbered = (k) => k.toString(3).padStart(9, '0').replace(/./g, (d) => '.XO'[d])
const played = (r) => r.pick(levels()[r.int(3, 9)])
const drawn = (r) => { const k = r.int(3, 9); let board = '.........'; r.shuffle(upTo(9)).slice(0, k).forEach((i, turn) => { board = put(board, i, 'XO'[turn % 2]) }); return board }
const changed = (r) => { const board = played(r), i = r.int(0, 8); return put(board, i, r.pick(['X', 'O', '.'])) }
export default {
  level: 'medium',
  sections: ['matrices'],
  call: {
    name: 'realBoards',
    takes: { boards: { type: 'string[]', label: 'Boards of nine letters', letters: 'XO.', lettersSay: 'only X, O and the dot', least: 1, upTo: 20000, most: 6 } },
    gives: 'int[]',
    valid: ({ boards }) => (boards.some((board) => board.length !== 9) ? 'Every board needs nine letters, three for each row.' : undefined),
  },
  examples: [
    { in: { boards: ['XO..X....', 'X.OX.OX.O', 'O.X.OXX.O', 'XOXOXOXOX', '..O.X..O.'] }, out: [0, 2, 3], why: 'On card 1 both have a full column, but the game was over after the first one. On card 3 the last X in the middle filled both diagonals at once. On card 4 O has made more moves than X, who begins.' },
    { in: { boards: ['X.OXOOX..', 'X.OXO.X..'] }, out: [1], why: 'Both boards have a column of X. On card 0 O has moved as often as X, so O made a move after the game was won. On card 1 X moved last.' },
    { in: { boards: ['.........', '.X.......', 'XX.......'] }, out: [0, 1], why: 'The empty board is the beginning of every game. Two moves of X in a row are not possible.' },
  ],
  hidden: [
    { name: 'Two or more marks ahead', in: { boards: ['X.X......', 'X..XO...X', 'O...X...O'] }, breaks: 'Looking for full lines only. X may be one mark ahead or level, and nothing else.', catches: ['Lets either of them begin'] },
    { name: 'The winner did not move last', in: { boards: ['XXX.O..OO', 'OOOXX..X.', 'XXXOO.XOO', 'X.XX.OOOO'] }, breaks: 'Seeing one winner and being content. Whoever has the line must also have made the last move.', catches: ['Never asks who moved last'] },
    { name: 'O wins, and X goes on', in: { boards: ['OX.XO.XXO', 'OXX.O.X.O', '.XOXOXO.X'] }, breaks: 'Checking this for a line of X only. After a line of O there is no further X either.', catches: ['Checks the last move for X only'] },
    { name: 'Two lines with one move', in: { boards: ['XXXXOOXOO', 'OXOXXXOXO', 'XOOXXXXOO', 'XOOOXOXXX'] }, breaks: 'Believing that only one line can be full. The last X may lie in two lines.', catches: ['Allows only one full line'] },
    { name: 'The diagonals', in: { boards: ['XO.OX.O.X', 'X.O.OXO.X', 'X..OXO..X'] }, breaks: 'Checking rows and columns only. A diagonal ends the game just the same.', catches: ['Overlooks the diagonals'] },
    { name: 'Three in the text, but not in a row', in: { boards: ['.OXXX.O.O', 'OX..OOOXX', 'XOXXXOO.O', '.XOOOXX..'] }, breaks: 'Searching the nine letters for XXX. Three letters next to each other may run over the end of a row.', catches: ['Takes three letters in the text for a row'] },
    { name: 'Full boards', in: { boards: ['XOXXOOOXX', 'XOXOXOOXO', 'OXOXXOXOX', 'XXOOOXXXO'] }, breaks: 'Taking every full board for real. With four X and five O nobody can have played by the rules.' },
    { name: 'A single card, and not a real one', in: { boards: ['XXXXXXXXX'] }, breaks: 'Returning something other than an empty list if nothing fits. X cannot fill the whole board.' },
    { name: 'Every board there is', size: 19683, make: (r, n) => ({ boards: r.shuffle(upTo(19683)).slice(0, n).map(numbered) }), breaks: 'Any rule that is right for nearly all boards. Here all 19,683 stand once, and 5,478 of them are real.', catches: ['Allows only one full line', 'Checks the last move for X only', 'Never asks who moved last'] },
    { name: 'Most cards, filled to the end', size: 20000, make: (r, n) => ({ boards: upTo(n).map(() => drawn(r)) }), breaks: 'Forgetting that a win ends the game. These boards have the right numbers of marks, but some were played on.', catches: ['Only compares the numbers of marks', 'Overlooks the diagonals'] },
    { name: 'Most cards, one field changed', size: 20000, make: 'random', breaks: 'Small slips in one of the rules. Every card here is real or one field away from it.' },
  ],
  random: (r, n = r.int(1, 6)) => ({ boards: upTo(n).map(() => (n > 6 ? r.pick([played, changed]) : r.pick([played, played, drawn, changed]))(r)) }),
  worst: (n) => ({ boards: upTo(n).map((i) => numbered((i * 7919) % 19683)) }),
  approaches: [{ code: { js: `
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6],
  [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const won = (board, mark) => LINES.some((line) => line.every((i) => board[i] === mark));

function realBoards(boards) {
  const found = [];                                  //@ begin
  boards.forEach((board, i) => {
    let x = 0, o = 0;                                //@ count
    for (const mark of board) {                      //@ count
      if (mark === 'X') x++;                         //@ count
      if (mark === 'O') o++;                         //@ count
    }
    const wrong = (x !== o && x !== o + 1)           //@ line
      || (won(board, 'X') && x !== o + 1)            //@ line
      || (won(board, 'O') && x !== o);               //@ line
    if (!wrong) found.push(i);                       //@ real
  });
  return found;                                      //@ end
}
` } }],
}
