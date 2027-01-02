// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function peaceful(n) {
  const first = [], second = []
  for (let c = 1; c < n; c += 2) first.push(c)
  for (let c = 0; c < n; c += 2) second.push(c)
  if (n % 6 === 2 && n > 2) { second[0] = 2; second[1] = 0; if (n > 6) { second.splice(2, 1); second.push(4) } }
  if (n % 6 === 3 && n > 3) { first.push(first.shift()); second.push(...second.splice(0, 2)) }
  return [...first, ...second]
}
const swapped = (columns, a, b) => columns.map((c, i) => (i === a ? columns[b] : i === b ? columns[a] : c))
const SMALL = [[1, 3, 5, 0, 2, 4], [4, 2, 0, 5, 3, 1], [2, 5, 1, 4, 0, 3, 6], [4, 0, 3, 6, 2, 5, 1], [4, 2, 0, 3, 1], [1, 4, 2, 0, 3], [0, 3, 1, 4, 2], [2, 6, 3, 0, 4, 1, 5], [5, 2, 0, 7, 3, 1, 6, 4]]
export default {
  level: 'easy',
  sections: ['matrices', 'hashing'],
  call: {
    name: 'anyAttack',
    takes: { columns: { type: 'int[]', label: 'Column of the queen in each row', min: 0, max: 199999, least: 1, upTo: 200000, most: 8 } },
    gives: 'bool',
    valid: ({ columns }) => (columns.every((c) => c < columns.length) ? null : `The board has as many columns as rows, so the columns go from 0 to ${columns.length - 1}.`),
  },
  examples: [
    { in: { columns: [3, 1, 4, 2, 0] }, out: false, why: 'Five different columns, and no two queens are as many rows apart as columns.' },
    { in: { columns: [4, 1, 5, 2, 0, 3] }, out: true, why: 'Row 0 has column 4, and row 4 has column 0: four rows down and four columns to the left.' },
    { in: { columns: [1, 4, 1, 3, 0] }, out: true, why: 'The queens in the rows 0 and 2 both stand in column 1.' },
  ],
  hidden: [
    { name: 'One queen', in: { columns: [0] }, breaks: 'Comparing a queen with herself. She shares her column with herself, but one queen attacks nobody.', catches: ['Compares a queen with herself'] },
    { name: 'Two rows', in: { columns: [1, 0] }, breaks: 'Starting to look two rows further down. Queens in rows next to each other can attack as well.' },
    { name: 'Down to the right', in: { columns: [1, 5, 2, 0, 3, 6, 4] }, breaks: 'Checking only the lines down to the left. The only attack is from row 0, column 1 to row 5, column 6.', catches: ['Checks only one of the slanting lines'] },
    { name: 'Down to the left', in: { columns: [3, 6, 4, 2, 0, 5, 1] }, breaks: 'Checking only the lines down to the right. The only attack is from row 1, column 6 to row 6, column 1.', catches: ['Looks at the columns only'] },
    { name: 'From corner to corner', in: { columns: [0, 2, 4, 6, 1, 3, 5, 7] }, breaks: 'Comparing each queen with the one above her and no others. Only the first and the last attack each other.', catches: ['Compares neighbouring rows only', 'Looks at the columns only'] },
    { name: 'One column, far apart', in: { columns: [1, 3, 5, 0, 4, 1] }, breaks: 'Forgetting the columns while thinking about slanting lines. The first and the last queen share column 1.', catches: ['Looks at the slanting lines only'] },
    { name: 'A sum like a difference', in: { columns: [4, 2, 0, 3, 1] }, breaks: 'Mixing up the two kinds of lines. Row 1 has the sum 3 and row 4 the difference 3, but these are two lines.', catches: ['Puts sums and differences into one set', 'Compares a queen with herself'] },
    { name: 'Above and below the middle', in: { columns: [2, 6, 3, 0, 4, 1, 5] }, breaks: 'Losing the minus. Row 2 has the difference −1 and row 6 the difference 1, and nobody attacks anybody.', catches: ['Takes the distance without its sign'] },
    { name: 'Two hundred thousand in peace', size: 200000, make: (r, n) => ({ columns: peaceful(n) }), want: () => false, breaks: 'Comparing every pair. Nobody attacks anybody, so all 20 billion pairs are looked at.', catches: ['every-pair', 'Puts sums and differences into one set'] },
    { name: 'Largest size, two rows swapped', size: 200000, make: (r, n) => { const a = n - 4, board = peaceful(n); return { columns: n < 12 ? board.map((_, i) => i) : swapped(board, a, a + 1) } }, want: () => true, breaks: 'Looking at columns, which are still all different, or at neighbouring rows. The attack goes over two rows, almost at the end.', catches: ['every-pair', 'Compares neighbouring rows only', 'Looks at the columns only'] },
    { name: 'Largest size, first and last', size: 200000, make: (r, n) => { const board = peaceful(n); board[n - 1] = board[0]; return { columns: board } }, want: () => true, breaks: 'Comparing every pair again. The last of all pairs is an attack: both queens stand in one column.', catches: ['every-pair', 'Compares neighbouring rows only'] },
  ],
  random(r, n) {
    if (n) { const board = peaceful(n); if (r.chance(0.5)) board[r.int(0, n - 1)] = r.int(0, n - 1); return { columns: board } }
    const board = [...r.pick(SMALL)]
    if (r.chance(0.35)) return { columns: board }
    if (r.chance(0.5)) return { columns: swapped(board, r.int(0, board.length - 1), r.int(0, board.length - 1)) }
    return { columns: r.list(r.int(1, 7), () => 0).map((_, i, all) => r.int(0, all.length - 1)) }
  },
  worst: (n) => ({ columns: peaceful(Math.max(4, n)) }),
  approaches: [{ code: { js: `
function anyAttack(columns) {
  const seen = new Set(), sums = new Set(), differences = new Set();   //@ begin
  for (let row = 0; row < columns.length; row++) {
    const column = columns[row];
    if (seen.has(column) || sums.has(row + column)         //@ check
        || differences.has(row - column)) {                //@ check
      return true;                                         //@ attack
    }
    seen.add(column);                                      //@ mark
    sums.add(row + column);                                //@ mark
    differences.add(row - column);                         //@ mark
  }
  return false;                                            //@ end
}
` } }],
}
