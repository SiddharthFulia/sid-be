// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const working = (r, width) => { let below = 0, standing = 0; for (let i = 0; i < width; i++) { const what = r.int(0, 3); if (what < 2 && i + 1 < width) i++; else if (what === 2) below += 2 ** i; else standing += 2 ** i } return [below, standing] }
export default {
  level: 'easy',
  sections: ['bits'],
  call: {
    name: 'rowsThatWork',
    takes: {
      width: { type: 'int', label: 'Cells in the row', min: 1, max: 30, most: 8 },
      rows: { type: 'int[][]', label: 'Questions (below, standing)', min: 0, max: 1073741823, least: 1, upTo: 50000, most: 4 },
    },
    gives: 'bool[]',
    valid({ width, rows }) {
      if (rows.some((row) => row.length !== 2)) return 'Each question needs two numbers, such as [1, 8].'
      const far = rows.flat().find((x) => x >= 2 ** width)
      if (far !== undefined) return `With ${width} ${width === 1 ? 'cell' : 'cells'} the numbers go up to ${2 ** width - 1}, and ${far} is larger.`
    },
  },
  examples: [
    { in: { width: 6, rows: [[1, 8], [2, 8], [3, 1]] }, out: [true, false, false], why: 'First question: cells 0 and 3 are filled, and two lying stones fit into 1, 2 and 4, 5. In the second one cell 0 is alone. In the third one cell 0 would be filled twice.' },
    { in: { width: 3, rows: [[0, 0], [1, 0], [2, 0], [0, 4]] }, out: [false, true, false, true], why: 'Three free cells are one too many. With cell 0 or cell 2 filled, the other two lie side by side. With cell 1 filled, they do not.' },
    { in: { width: 1, rows: [[0, 0], [1, 0], [0, 1], [1, 1]] }, out: [false, true, true, false], why: 'A single cell has to be filled exactly once, and no lying stone fits in.' },
  ],
  hidden: [
    { name: 'All cells free', in: { width: 8, rows: [[0, 0]] }, breaks: 'Taking 0 for “nothing to do”. Four lying stones fill this row.' },
    { name: 'All cells filled', in: { width: 5, rows: [[31, 0], [0, 31], [21, 10], [21, 14]] }, breaks: 'A row without free cells. It works if each cell is filled once, and the last question fills one of them twice.', catches: ['Does not mind a cell that is filled twice'] },
    { name: 'One cell left at the end', in: { width: 7, rows: [[0, 0], [1, 8], [64, 0]] }, breaks: 'Checking a stretch of free cells only when a filled one follows. Here the row ends first.', catches: ['Forgets the stretch at the end of the row'] },
    { name: 'Even stretches at odd places', in: { width: 6, rows: [[1, 32], [33, 0], [1, 2]] }, breaks: 'Expecting lying stones only in cells 0 and 1, 2 and 3, 4 and 5. They may begin anywhere.', catches: ['Lays stones only from even cells'] },
    { name: 'An even number, but all alone', in: { width: 8, rows: [[85, 0], [0, 170], [17, 68], [34, 0]] }, breaks: 'Counting the free cells. Four of them are free in the first question, and no two are neighbours.', catches: ['Counts the free cells'] },
    { name: 'Thirty cells', in: { width: 30, rows: [[0, 0], [536870912, 1], [536870912, 0], [1073741823, 1]] }, breaks: 'The highest bit. Cell 29 is the last one, and nothing may be read behind it.', catches: ['Does not mind a cell that is filled twice'] },
    { name: 'Most questions, all cells free', size: 50000, make: (r, n) => ({ width: 30, rows: range(0, n).map(() => [0, 0]) }), want: ({ rows }) => rows.map(() => true), breaks: 'Trying out ways to lay the stones. There is only one, and it is found from left to right.' },
    { name: 'Most questions, by chance', size: 50000, make: 'random', breaks: 'All mistakes at once: rows that work, and others in which one or two cells were changed.', catches: ['Counts the free cells', 'Does not mind a cell that is filled twice', 'Lays stones only from even cells'] },
  ],
  random(r, n) {
    const width = n ? 30 : r.int(1, 8)
    return { width, rows: r.list(n || r.int(1, 4), () => { const row = working(r, width); for (let k = r.int(0, 2); k; k--) { const i = r.int(0, 1), bit = 2 ** r.int(0, width - 1); row[i] += Math.floor(row[i] / bit) % 2 ? -bit : bit } return row }) }
  },
  worst: (n) => ({ width: 30, rows: range(0, n).map(() => [0, 0]) }),
  approaches: [{ code: { js: `
function rowsThatWork(width, rows) {
  const all = (1 << width) - 1, answer = [];
  for (const [below, standing] of rows) {
    let fits = (below & standing) === 0;
    let free = all & ~(below | standing);      //@ free
    while (fits && free) {
      const low = free & -free;                //@ low
      if (free & (low << 1)) {
        free -= 3 * low;                       //@ pair
      } else {
        fits = false;                          //@ alone
      }
    }
    answer.push(fits);                         //@ answer
  }
  return answer;                               //@ end
}
` } }],
}
