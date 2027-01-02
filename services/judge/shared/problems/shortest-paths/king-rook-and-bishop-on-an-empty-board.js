// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const chance = (r, size) => ({ size, start: [r.int(0, size - 1), r.int(0, size - 1)], goal: [r.int(0, size - 1), r.int(0, size - 1)] })
export default {
  level: 'easy',
  sections: ['matrices', 'graph-search'],
  call: {
    name: 'fewestMoves',
    takes: {
      size: { type: 'int', label: 'Size of the board', min: 1, max: 1000000000, most: 8 },
      start: { type: 'int[]', label: 'Start [row, column]', min: 0, max: 999999999, least: 2, upTo: 2, most: 2 },
      goal: { type: 'int[]', label: 'Goal [row, column]', min: 0, max: 999999999, least: 2, upTo: 2, most: 2 },
    },
    gives: 'int[]',
    valid({ size, start, goal }) {
      for (const x of [...start, ...goal]) if (x >= size) return `There is no row or column ${x}. The last one is ${size - 1}.`
    },
  },
  examples: [
    { in: { size: 7, start: [5, 1], goal: [1, 3] }, out: [4, 2, 2], why: 'The king has to go up 4 rows and can go to the right on the way. The rook needs one move for the row and one for the column. The bishop goes to (2, 4) and from there to (1, 3).' },
    { in: { size: 5, start: [0, 2], goal: [0, 3] }, out: [1, 1, -1], why: 'The fields lie side by side. King and rook need one move, but the bishop always stays on fields of its own colour.' },
    { in: { size: 4, start: [3, 0], goal: [3, 0] }, out: [0, 0, 0], why: 'The piece is there already.' },
  ],
  hidden: [
    { name: 'A board with one field', in: { size: 1, start: [0, 0], goal: [0, 0] }, breaks: 'Counting a move although there is nowhere to go. All three numbers are 0.', catches: ['Gives the rook two moves every time'] },
    { name: 'Already there', in: { size: 6, start: [2, 4], goal: [2, 4] }, breaks: 'Saying that the bishop needs one move, because the fields lie on the same diagonal.', catches: ['Forgets that the bishop is there already'] },
    { name: 'Along a diagonal', in: { size: 6, start: [1, 4], goal: [4, 1] }, breaks: 'Letting the king walk round the corner with 6 moves. Slanting, he needs 3, and the bishop needs one.', catches: ['Walks the king round the corner'] },
    { name: 'Two fields along a row', in: { size: 5, start: [0, 1], goal: [0, 3] }, breaks: 'Believing that the bishop can only get to fields on its own two diagonals. It turns at (1, 2).', catches: ['Lets the bishop move only once', 'Gives the rook two moves every time'] },
    { name: 'From corner to corner beside', in: { size: 5, start: [4, 0], goal: [4, 4] }, breaks: 'Turning outside the board. The bishop has to turn at (2, 2), since there is no row 6.', catches: ['Lets the bishop move only once'] },
    { name: 'The other colour', in: { size: 6, start: [0, 0], goal: [5, 2] }, breaks: 'Giving the bishop two moves for everything that is not on its diagonal. 0 + 0 is even and 5 + 2 is odd.', catches: ['Forgets the colours'] },
    { name: 'One step down', in: { size: 2, start: [0, 1], goal: [1, 1] }, breaks: 'Mixing up rows and columns, or taking the smaller of the two distances for the king. That would be 0 here.', catches: ['Takes the shorter side for the king'] },
    { name: 'Thirty rows', size: 30, make: (r, n) => ({ size: n, start: [n - 1, 2], goal: [4, 17] }), breaks: 'Being right only on the board with 8 rows that everybody knows.' },
    { name: 'Largest board, by chance', size: 1000000000, make: 'random', breaks: 'Searching in rings. After one move the rook can already stand on two billion fields.', catches: ['rings'] },
    { name: 'Largest board, from corner to corner', size: 1000000000, make: 'worst', breaks: 'Searching in rings, or walking field by field. The king alone needs 999,999,999 moves.', catches: ['rings'] },
    { name: 'Largest board, next door', size: 1000000000, make: (r, n) => ({ size: n, start: [n - 1, n - 2], goal: [n - 1, n - 1] }), breaks: 'Searching for the bishop until every field of its colour has been seen, only to say -1.', catches: ['rings'] },
  ],
  random(r, n) {
    if (n) return chance(r, n)
    const x = chance(r, r.int(1, 7))
    return r.chance(0.15) ? { ...x, goal: [...x.start] } : x
  },
  worst: (n) => ({ size: n, start: [0, 0], goal: [n - 1, n - 1] }),
  approaches: [{ code: { js: `
function fewestMoves(size, start, goal) {
  const down = Math.abs(start[0] - goal[0]);            //@ far
  const right = Math.abs(start[1] - goal[1]);           //@ far
  const king = Math.max(down, right);                //@ king
  const rook = (down ? 1 : 0) + (right ? 1 : 0);     //@ rook
  let bishop;
  if ((down + right) % 2 === 1) {
    bishop = -1;                                     //@ colour
  } else if (down === 0 && right === 0) {
    bishop = 0;                                      //@ here
  } else if (down === right) {
    bishop = 1;                                      //@ one
  } else {
    bishop = 2;                                      //@ two
  }
  return [king, rook, bishop];                       //@ end
}
` } }],
}
