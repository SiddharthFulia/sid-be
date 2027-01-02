// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const lineOf = ([kind, place]) => `${kind ? 'column' : 'row'} ${place}`
export default {
  level: 'easy',
  sections: ['matrices', 'hashing'],
  call: {
    name: 'visibleCells',
    takes: {
      rows: { type: 'int', label: 'Rows', min: 1, max: 100000, most: 5 },
      columns: { type: 'int', label: 'Columns', min: 1, max: 100000, most: 6 },
      strips: { type: 'int[][]', label: 'Strips: 0 row or 1 column, place', min: 0, max: 99999, least: 1, upTo: 100000, most: 8 },
    },
    gives: 'int[]',
    valid({ rows, columns, strips }) {
      if (strips.some((s) => s.length !== 2)) return 'Strips: each one has two numbers, such as [0, 2] for row 2.'
      if (strips.some(([kind]) => kind > 1)) return 'Strips: the first number is 0 for a row or 1 for a column.'
      const far = strips.find(([kind, place]) => place >= (kind ? columns : rows))
      if (far) return `Strips: there is no ${lineOf(far)}.`
    },
  },
  examples: [
    { in: { rows: 4, columns: 5, strips: [[0, 1], [1, 3], [0, 2], [1, 0], [0, 1]] }, out: [0, 2, 4, 3, 5], why: 'The last strip lies on top, so all 5 cells of row 1 show it. It hides strip 0 completely. Of column 0 the cell in row 1 is gone, which leaves 3. Row 2 has lost its cell in column 0. Column 3 is covered in rows 1 and 2, so 2 cells are left.' },
    { in: { rows: 2, columns: 2, strips: [[1, 1], [1, 0]] }, out: [2, 2], why: 'Two columns side by side do not touch each other.' },
  ],
  hidden: [
    { name: 'A single strip', in: { rows: 5, columns: 1, strips: [[1, 0]] }, breaks: 'Mixing up the lengths. A strip along a column is as long as there are rows, here 5.', catches: ['Mixes up rows and columns'] },
    { name: 'A single cell', in: { rows: 1, columns: 1, strips: [[1, 0], [0, 0]] }, breaks: 'Counting the crossing for both strips. There is only one cell, and only the later strip can be seen in it.', catches: ['Counts crossings for both strips'] },
    { name: 'The same row three times', in: { rows: 3, columns: 4, strips: [[0, 2], [0, 2], [0, 2]] }, breaks: 'Giving each strip its cells although a later one lies in the same row. The first two are hidden completely.', catches: ['Forgets that a line can come twice'] },
    { name: 'One column, two strips, one row', in: { rows: 3, columns: 4, strips: [[0, 1], [1, 2], [1, 2]] }, breaks: 'Taking two cells from the row, one for each strip. Both lie in the same column, so only one cell is hidden.', catches: ['Forgets that a line can come twice'] },
    { name: 'More columns than rows', in: { rows: 2, columns: 6, strips: [[1, 5], [0, 0]] }, breaks: 'Mixing up the lengths. A strip along a row is as long as there are columns, here 6.', catches: ['Mixes up rows and columns'] },
    { name: 'A row under every column', in: { rows: 3, columns: 3, strips: [[0, 0], [1, 1], [1, 0], [1, 2]] }, breaks: 'Going from the first strip to the last. The row is hidden at the end, although it came first.', catches: ['Goes from the first to the last'] },
    { name: 'Largest size, every line once', size: 100000, make: (r, n) => { const half = n >> 1; return { rows: half, columns: n - half, strips: r.shuffle(range(0, n).map((i) => (i < half ? [0, i] : [1, i - half]))) } }, breaks: 'Comparing each strip with all later ones. No line comes twice here, so none of the walks ends early.', catches: ['all-later-strips', 'Counts crossings for both strips'] },
    { name: 'Largest size, rows before columns', size: 100000, make: (r, n) => { const half = n >> 1; return { rows: half, columns: n, strips: range(0, 2 * half).map((i) => (i < half ? [0, i] : [1, i - half])) } }, want: ({ rows, columns, strips }) => strips.map(([kind]) => (kind ? rows : columns - rows)), breaks: 'Comparing each strip with all later ones. All rows come first, and each of them is crossed by the same 50,000 columns.', catches: ['all-later-strips', 'Goes from the first to the last'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Building the board: it would have 10 billion cells. A third of the strips share their line with a later one.', catches: ['all-later-strips', 'Forgets that a line can come twice', 'Goes from the first to the last'] },
  ],
  random(r, size) {
    const rows = size ?? r.int(1, 5), columns = size ?? r.int(1, 6)
    return { rows, columns, strips: r.list(size ?? r.int(1, 8), () => { const kind = r.int(0, 1); return [kind, r.int(0, (kind ? columns : rows) - 1)] }) }
  },
  worst: (n) => ({ rows: n, columns: n, strips: range(0, n).map((i) => [i % 2, i >> 1]) }),
  approaches: [{ code: { js: `
function visibleCells(rows, columns, strips) {
  const taken = [new Set(), new Set()], visible = new Array(strips.length).fill(0);  //@ begin
  let freeRows = rows, freeColumns = columns;         //@ begin
  for (let s = strips.length - 1; s >= 0; s--) {
    const [kind, place] = strips[s];
    if (taken[kind].has(place)) continue;             //@ skip
    taken[kind].add(place);                           //@ take
    if (kind === 0) {
      visible[s] = freeColumns;                       //@ row
      freeRows--;                                     //@ row
    } else {
      visible[s] = freeRows;                          //@ column
      freeColumns--;                                  //@ column
    }
  }
  return visible;                                     //@ end
}
` } }],
}
