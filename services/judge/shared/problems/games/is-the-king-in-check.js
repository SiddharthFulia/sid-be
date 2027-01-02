// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const LINES = [[-1, -1, 'Slanting up to the left'], [-1, 0, 'Above'], [-1, 1, 'Slanting up to the right'], [0, -1, 'To the left'], [0, 1, 'To the right'], [1, -1, 'Slanting down to the left'], [1, 0, 'Below'], [1, 1, 'Slanting down to the right']]
const JUMPS = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]
const inside = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8
const EMPTY = '........'
function position(r, n) {
  const cells = Array(64).fill('.'), white = r.chance(0.5), put = (at, p) => { if (cells[at] === '.') cells[at] = p }
  const king = r.int(0, 63), [kr, kc] = [king >> 3, king % 8], beside = LINES.map(([dr, dc]) => [kr + dr, kc + dc]).filter(([y, x]) => inside(y, x))
  const [oy, ox] = r.pick(beside), other = r.chance(0.3) ? 8 * oy + ox : (king + r.int(1, 63)) % 64
  cells[king] = white ? 'K' : 'k'; cells[other] = white ? 'k' : 'K'
  for (let i = 0; i < n; i++) {
    const enemy = (p) => (white ? p : p.toUpperCase())
    if (r.chance(0.5)) {
      const jump = r.chance(0.3), [dr, dc] = r.pick(jump ? JUMPS : LINES), far = jump ? 1 : r.pick([1, 1, 2, 3, 4]), to = [kr + dr * far, kc + dc * far]
      if (inside(...to)) put(to[0] * 8 + to[1], enemy(jump ? 'n' : r.pick([...'qrbp'])))
    } else put(r.int(0, 63), r.pick([...'QRBNPPqrbnpp']))
  }
  return { board: upTo(8).map((i) => cells.slice(8 * i, 8 * i + 8).join('')), white }
}
export default {
  level: 'easy',
  sections: ['matrices'],
  call: {
    name: 'firstAttacker',
    takes: {
      board: { type: 'string[]', label: 'Board, eight rows', letters: 'KQRBNPkqrbnp.', lettersSay: 'only K, Q, R, B, N and P, large or small, and the dot', least: 8, upTo: 8, most: 8 },
      white: { type: 'bool', label: 'Is it about the white king' },
    },
    gives: 'int[]',
    valid: ({ board }) => (board.some((row) => row.length !== 8) ? 'Every row needs eight letters.' : ['K', 'k'].some((k) => board.join('').split(k).length !== 2) ? 'There has to be one white king and one black king.' : undefined),
  },
  examples: [
    { in: { board: ['....k...', EMPTY, '.b......', EMPTY, '......n.', '....P.p.', '.....K..', 'r.......'], white: true }, out: [5, 7], why: 'The bishop looks towards the king, but the white pawn stands in between. The knight attacks it, and so does the black pawn. The knight comes first in reading order.' },
    { in: { board: ['..R..n.k', '.......P', '....B...', '.......N', EMPTY, '..K.....', EMPTY, EMPTY], white: false }, out: [], why: 'The black knight shields its king from the rook. The pawn right below the king attacks only the field beside it. Bishop and knight do not reach it.' },
    { in: { board: [EMPTY, EMPTY, '....P...', '...k....', '..P.....', EMPTY, EMPTY, '......K.'], white: false }, out: [5, 3], why: 'White pawns attack upwards. So the lower one attacks the king, and the upper one does not.' },
  ],
  hidden: [
    { name: 'Only two kings', in: { board: [EMPTY, '.K......', EMPTY, EMPTY, EMPTY, '.....k..', EMPTY, EMPTY], white: true }, breaks: 'Code that expects an attacker and returns something else than an empty list when there is none.' },
    { name: 'Two kings side by side', in: { board: [EMPTY, EMPTY, EMPTY, '...Kk...', EMPTY, EMPTY, EMPTY, EMPTY], white: true }, breaks: 'Leaving out the king among the attackers. In a real game this never happens, but the statement allows it.', catches: ['Forgets that a king attacks as well'] },
    { name: 'Kings that touch at a corner', in: { board: [EMPTY, '...K....', '..k....R', EMPTY, EMPTY, EMPTY, EMPTY, EMPTY], white: false }, breaks: 'Forgetting the king once more. Here a rook attacks from the right as well, but the white king comes first in reading order.', catches: ['Forgets that a king attacks as well'] },
    { name: 'A king in the corner', in: { board: ['k.....N.', '.......N', EMPTY, '....K...', EMPTY, EMPTY, EMPTY, EMPTY], white: false }, breaks: 'Jumping over the edge of the board. With the fields numbered from 0 to 63 a knight seems to come out at the other side.', catches: ['Lets knights jump round the edge'] },
    { name: 'A king at the right edge', in: { board: ['.k......', EMPTY, EMPTY, '.......K', '.n......', '.n......', EMPTY, EMPTY], white: true }, breaks: 'Checking only the number of the field. Both knights stand far to the left, one row or two rows further down.', catches: ['Lets knights jump round the edge'] },
    { name: 'A pawn above the king', in: { board: [EMPTY, EMPTY, '......P.', '.N.....k', EMPTY, EMPTY, EMPTY, 'K.......'], white: false }, breaks: 'Mixing up the directions. White pawns attack upwards, and this one has passed the black king already.', catches: ['Turns the pawns round', 'Lets knights jump round the edge'] },
    { name: 'Two black pawns below', in: { board: ['k.......', EMPTY, EMPTY, EMPTY, '..K.....', '.p.p....', EMPTY, EMPTY], white: true }, breaks: 'Letting pawns attack backwards. Black pawns go down the board and threaten what lies below them.', catches: ['Turns the pawns round'] },
    { name: 'A pawn right in front', in: { board: [EMPTY, '...k....', '...P....', EMPTY, EMPTY, EMPTY, '.....K..', EMPTY], white: false }, breaks: 'Confusing where a pawn goes with what it attacks. Straight ahead it only walks, and only if the field is free.', catches: ['Lets pawns attack straight ahead'] },
    { name: 'Own pieces all around', in: { board: ['.......k', EMPTY, EMPTY, '..PRP...', '..QKQ...', '..NBN...', EMPTY, EMPTY], white: true }, breaks: 'Not looking at the colour. Two queens and a rook stand right beside the king, but they are his own.', catches: ['Does not look at the colour'] },
    { name: 'From corner to corner', in: { board: ['q.......', EMPTY, EMPTY, EMPTY, '.k......', EMPTY, EMPTY, '.......K'], white: true }, breaks: 'Ending the walk too early. The queen looks along the whole slanting line over six empty fields.' },
    { name: 'A rook far below', in: { board: [EMPTY, '..k.....', EMPTY, EMPTY, EMPTY, '.......K', EMPTY, '..R....Q'], white: false }, breaks: 'Looking along the slanting lines only, or only upwards. This rook stands straight below the king, six rows away.' },
    { name: 'The last field is taken', in: { board: ['q......r', EMPTY, '......k.', EMPTY, EMPTY, EMPTY, '......PP', '.......K'], white: true }, breaks: 'Not checking the field right beside the king. Both lines are closed there by a white pawn.', catches: ['Looks through the pieces in between'] },
    { name: 'Rook and bishop on the wrong lines', in: { board: ['...b....', EMPTY, '.r......', '...K....', '....r...', 'b.......', EMPTY, '.......k'], white: true }, breaks: 'Treating all pieces with long lines like a queen. The bishop above stands in the same column, and a rook touches the king at a corner.' },
    { name: 'Attacked from every side', in: { board: ['k.......', EMPTY, '..n.n...', '..qqq...', '..qKq...', '..qqq...', EMPTY, EMPTY], white: true }, breaks: 'Returning the first attacker that is found on the way round. In reading order the knight above the queens comes first.', catches: ['Takes the first one it meets on the way round'] },
    { name: 'A full board', in: { board: ['rnbqkbnr', 'pppppppp', 'RNBQRBNR', 'PPPNPPPP', 'pnpppppp', 'bbqrrqbb', 'PPPPPPPP', 'RNBQKBNR'], white: false }, breaks: 'Giving up when all neighbouring fields are taken. No line is open here, and no white knight is near enough either.', catches: ['Looks through the pieces in between'] },
  ],
  random: (r, n = r.int(1, 9)) => position(r, Math.min(n, 40)),
  worst: () => ({ board: ['qrqrqrqr', 'rqrqrqrq', EMPTY, EMPTY, EMPTY, EMPTY, '........', 'k......K'], white: true }),
  approaches: [{ code: { js: `
function firstAttacker(board, white) {
  const king = white ? 'K' : 'k';                            //@ find
  const kingRow = board.findIndex((row) => row.includes(king));   //@ find
  const kingCol = board[kingRow].indexOf(king);              //@ find
  const [queen, rook, bishop, knight, pawn, other] = white ? 'qrbnpk' : 'QRBNPK';   //@ find
  const pawnSide = white ? -1 : 1;                           //@ find
  const inside = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
  let best = 64;                                             //@ find

  for (let down = -1; down <= 1; down++) {
    for (let right = -1; right <= 1; right++) {
      if (down === 0 && right === 0) continue;
      let row = kingRow + down, col = kingCol + right, far = 1;   //@ walk
      while (inside(row, col) && board[row][col] === '.') {  //@ walk
        row += down;
        col += right;
        far++;
      }
      if (!inside(row, col)) continue;                       //@ walk
      const piece = board[row][col];
      const slanting = down !== 0 && right !== 0;
      let hit = piece === queen || piece === (slanting ? bishop : rook);   //@ test
      if (far === 1 && piece === other) hit = true;          //@ test
      if (far === 1 && piece === pawn && slanting && down === pawnSide) hit = true;   //@ test
      if (hit) {
        best = Math.min(best, 8 * row + col);                //@ keep
      }
    }
  }

  for (const down of [-2, -1, 1, 2]) {                       //@ jump
    for (const side of [-1, 1]) {                            //@ jump
      const row = kingRow + down, col = kingCol + side * (3 - Math.abs(down));   //@ jump
      if (inside(row, col) && board[row][col] === knight) {  //@ jump
        best = Math.min(best, 8 * row + col);                //@ knight
      }
    }
  }

  if (best === 64) {
    return [];                                               //@ none
  }
  return [Math.floor(best / 8) + 1, best % 8 + 1];           //@ end
}
` } }],
}
