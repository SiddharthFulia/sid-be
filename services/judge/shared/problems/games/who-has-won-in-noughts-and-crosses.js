// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const allFields = (n) => upTo(n * n).map((i) => [Math.floor(i / n), i % n])
function linesOf(n, at) {
  const out = []
  for (const r of upTo(n)) if (!at || at[0] === r) out.push({ name: `row ${r}`, cells: upTo(n).map((c) => [r, c]) })
  for (const c of upTo(n)) if (!at || at[1] === c) out.push({ name: `column ${c}`, cells: upTo(n).map((r) => [r, c]) })
  if (!at || at[0] === at[1]) out.push({ name: 'the falling diagonal', cells: upTo(n).map((i) => [i, i]) })
  if (!at || at[0] + at[1] === n - 1) out.push({ name: 'the rising diagonal', cells: upTo(n).map((i) => [i, n - 1 - i]) })
  return out
}
export default {
  level: 'easy',
  sections: ['matrices'],
  call: {
    name: 'whoHasWon',
    takes: {
      n: { type: 'int', label: 'Side of the board', min: 1, max: 200, most: 4 },
      moves: { type: 'int[][]', label: 'Moves, each with row and column', min: 0, max: 199, least: 0, upTo: 40000, most: 16 },
    },
    gives: 'string',
    valid({ n, moves }) {
      if (moves.some((move) => move.length !== 2)) return 'Each move needs a row and a column, such as [0, 2].'
      if (moves.some(([r, c]) => r >= n || c >= n)) return `Rows and columns go from 0 to ${n - 1} here.`
      if (new Set(moves.map(([r, c]) => r * n + c)).size < moves.length) return 'A field can be taken only once.'
    },
  },
  examples: [
    { in: { n: 3, moves: [[0, 0], [1, 1], [2, 2], [0, 2], [2, 0], [1, 0], [2, 1]] }, out: 'X', why: 'With the last move X has all three fields of row 2.' },
    { in: { n: 3, moves: [[0, 0], [1, 1], [0, 1], [0, 2], [2, 2], [2, 0]] }, out: 'O', why: 'O gets three in a row with move 6, on the diagonal that rises to the right.' },
    { in: { n: 3, moves: [[0, 0], [1, 0], [0, 1], [1, 1], [2, 2], [1, 2], [0, 2]] }, out: 'O', why: 'O fills row 1 with move 6. That X fills row 0 afterwards does not count any more.' },
    { in: { n: 3, moves: [[1, 1], [0, 0], [0, 2], [2, 0], [1, 0], [1, 2], [0, 1], [2, 1], [2, 2]] }, out: 'draw', why: 'All nine fields are taken, and each line has both marks in it.' },
    { in: { n: 3, moves: [[1, 1], [0, 1]] }, out: 'open', why: 'Seven fields are free and nobody has a line.' },
  ],
  cases: [
    { name: 'Nothing played yet', in: { n: 3, moves: [] } },
    { name: 'A single field', in: { n: 1, moves: [[0, 0]] } },
    { name: 'Won with the very last field', in: { n: 3, moves: [[0, 0], [0, 1], [1, 1], [0, 2], [1, 2], [1, 0], [2, 1], [2, 0], [2, 2]] } },
    { name: 'Field 16 of 16 decides', in: { n: 4, moves: [[0, 0], [0, 2], [0, 1], [1, 1], [1, 0], [2, 0], [1, 2], [3, 2], [2, 1], [0, 3], [2, 2], [1, 3], [3, 0], [2, 3], [3, 1], [3, 3]] } },
    { name: 'Three in a row on a board of 4', in: { n: 4, moves: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]] } },
    { name: 'Both have a column, O was first', in: { n: 3, moves: [[0, 0], [0, 2], [1, 0], [1, 2], [0, 1], [2, 2], [2, 0]] } },
    { name: 'Both have a row, X was first', in: { n: 3, moves: [[2, 0], [0, 0], [2, 1], [0, 1], [2, 2], [0, 2]] } },
    { name: 'O closes a column late', in: { n: 3, moves: [[0, 0], [0, 1], [2, 0], [1, 1], [1, 2], [1, 0], [2, 2], [2, 1], [0, 2]] } },
    { name: 'Two moves on a board of 2', in: { n: 2, moves: [[0, 0], [1, 1]] } },
  ],
  large: [40000],
  random(r, size) {
    const n = size ? Math.floor(Math.sqrt(size)) : r.pick([2, 3, 3, 3, 3, 4]), fields = r.shuffle(allFields(n))
    if (!size) return { n, moves: fields.slice(0, r.int(Math.min(3, n), n * n)) }
    if (r.chance(0.5)) return { n, moves: fields }
    // X gets a whole line, and its last field comes late in the game
    const line = new Set(linesOf(n)[r.int(0, 2 * n + 1)].cells.map(([y, x]) => y * n + x)), own = fields.filter(([y, x]) => line.has(y * n + x)), rest = fields.filter(([y, x]) => !line.has(y * n + x))
    const half = Math.ceil(fields.length / 2) - own.length, xs = [...r.shuffle([...own.slice(1), ...rest.slice(0, half)]), own[0]], os = rest.slice(half)
    return { n, moves: fields.map((_, i) => (i % 2 ? os[(i - 1) / 2] : xs[i / 2])).filter(Boolean) }
  },
  worst: (n) => { const side = Math.max(1, Math.floor(Math.sqrt(n))); return { n: side, moves: allFields(side).map(([r, c]) => [r, (c + 2 * r + (r % 2)) % side]) } },
  approaches: [{ code: { js: `
function whoHasWon(n, moves) {
  const rows = Array(n).fill(0), columns = Array(n).fill(0);   //@ begin
  let falling = 0, rising = 0;
  for (let turn = 0; turn < moves.length; turn++) {
    const [r, c] = moves[turn], step = turn % 2 === 0 ? 1 : -1;
    rows[r] += step;                                   //@ add
    columns[c] += step;                                //@ add
    if (r === c) falling += step; //@ falling
    if (r + c === n - 1) rising += step; //@ rising
    const full = step * n;
    if (rows[r] === full || columns[c] === full || falling === full || rising === full) { //@ full
      return step === 1 ? 'X' : 'O';                   //@ won
    }
  }
  return moves.length === n * n ? 'draw' : 'open';     //@ end
}
` } }],
}
