// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]
const lineOf = (f, mark) => LINES.find((line) => line.every((i) => f[i] === mark))
const freeIn = (f) => [...f.keys()].filter((i) => f[i] === '.')
const toMove = (free) => (free % 2 ? 'X' : 'O')
export default {
  level: 'medium',
  sections: ['backtracking'],
  call: {
    name: 'caramelsForX',
    takes: { board: { type: 'string[]', label: 'Board, three rows', least: 3, upTo: 3, most: 3 } },
    gives: 'int',
    valid({ board }) {
      if (board.some((row) => !/^[XO.]{3}$/.test(row))) return 'Board: three signs in each row, X, O or . for a free field.'
      const f = [...board.join('')], x = f.filter((c) => c === 'X').length, o = f.filter((c) => c === 'O').length
      if (x - o !== 0 && x - o !== 1) return `X begins and they take turns, so there are as many X as O or one X more. Here are ${x} X and ${o} O.`
      if (lineOf(f, 'X') || lineOf(f, 'O')) return 'This game is over: somebody has three in a line.'
      if (x + o === 9) return 'This game is over: no field is free.'
    },
  },
  examples: [
    { in: { board: ['XOO', '.X.', '.XO'] }, out: 0, why: 'X has to take field 6, or O wins there. Now O must block field 4, and the last field changes nothing. That is a draw.' },
    { in: { board: ['XOX', 'X.O', '.O.'] }, out: 3, why: 'X takes field 7 and has the first column. Two fields are free, so that is 1 + 2 = 3. With field 5 X would win as well, but only at the end.' },
    { in: { board: ['XX.', '.O.', '...'] }, out: 0, why: 'O blocks field 3 and threatens field 7. Then X has to block, and so on until the board is full.' },
    { in: { board: ['...', '...', '...'] }, out: 0, why: 'On an empty board nobody can force a win.' },
  ],
  cases: [
    { name: 'One free field, it completes a column', in: { board: ['XOX', 'OOX', 'OX.'] } },
    { name: 'O can win at once', in: { board: ['XX.', 'OO.', '.X.'] } },
    { name: 'O has to block', in: { board: ['X..', 'XO.', '...'] } },
    { name: 'X wins with the fifth mark', in: { board: ['X.X', '.O.', 'O..'] } },
    { name: 'An early win is worth more', in: { board: ['X..', 'O.X', '.O.'] } },
    { name: 'O answers the corner at the edge', in: { board: ['XO.', '...', '...'] } },
    { name: 'O answers in the far corner', in: { board: ['X..', '...', '..O'] } },
    { name: 'Two corners against the middle', in: { board: ['X..', '.O.', '..X'] } },
    { name: 'X has begun in the middle', in: { board: ['...', '.X.', '...'] } },
    { name: 'O cannot close two gaps', in: { board: ['XO.', '.XO', 'X..'] } },
  ],
  random(r) {
    for (;;) {
      const f = Array(9).fill('.'), left = r.pick([2, 3, 3, 4, 4, 5])
      for (const i of r.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(left)) f[i] = toMove(freeIn(f).length)
      if (!lineOf(f, 'X') && !lineOf(f, 'O')) return { board: [0, 3, 6].map((i) => f.slice(i, i + 3).join('')) }
    }
  },
  approaches: [{ code: { js: `
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6]];

function caramelsForX(board) {
  const known = new Map();

  function value(fields) {
    if (known.has(fields)) return known.get(fields);   //@ known
    const free = fields.split('.').length - 1;
    const mark = free % 2 === 1 ? 'X' : 'O', other = mark === 'X' ? 'O' : 'X';
    let best = mark === 'X' ? -10 : 10;
    if (LINES.some((line) => line.every((i) => fields[i] === other))) {
      best = other === 'X' ? free + 1 : -(free + 1);   //@ won
    } else if (free === 0) {
      best = 0;                                        //@ draw
    } else {
      for (let i = 0; i < 9; i++) {
        if (fields[i] !== '.') continue;
        const next = value(fields.slice(0, i) + mark + fields.slice(i + 1));   //@ move
        best = mark === 'X' ? Math.max(best, next) : Math.min(best, next);   //@ choose
      }
    }
    known.set(fields, best);
    return best;
  }

  return value(board.join(''));                        //@ begin end
}
` } }],
}
