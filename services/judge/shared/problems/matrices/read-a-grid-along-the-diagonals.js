// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (n, from = 0) => Array.from({ length: n }, (_, i) => from + i)
const list = (words) => words.join(', ').replace(/, (?=[^,]*$)/, ' and ')
export default {
  level: 'medium',
  call: {
    name: 'stitchOrder',
    takes: { pattern: { type: 'int[][]', label: 'Pattern, row by row', min: 0, max: 99, least: 1, upTo: 150, most: 5 } },
    gives: 'int[]',
    valid({ pattern }) {
      if (!pattern[0].length || pattern.some((row) => row.length !== pattern[0].length)) return 'Pattern: all rows need the same number of cells, at least one.'
      if (pattern[0].length > 150) return 'Pattern: at most 150 cells in a row.'
    },
  },
  examples: [
    { in: { pattern: [[4, 1, 7, 3], [8, 2, 9, 5], [6, 12, 10, 11]] }, out: [4, 8, 1, 7, 2, 6, 12, 9, 3, 5, 10, 11], why: 'After the 4 the needle goes up over 8 and 1, down over 7, 2 and 6, up over 12, 9 and 3, down over 5 and 10, and ends at 11.' },
    { in: { pattern: [[5, 3], [8, 6], [2, 9]] }, out: [5, 8, 3, 6, 2, 9], why: 'The slanted rows are 5, then 8 and 3 upwards, then 6 and 2 downwards, then 9.' },
    { in: { pattern: [[9, 8, 7]] }, out: [9, 8, 7], why: 'In a single row every slanted row has one cell only.' },
  ],
  cases: [
    { name: 'A single cell', in: { pattern: [[7]] } },
    { name: 'A single column', in: { pattern: [[3], [1], [4], [1]] } },
    { name: 'Two by two', in: { pattern: [[1, 2], [3, 4]] } },
    { name: 'Three by three', in: { pattern: [[1, 2, 3], [4, 5, 6], [7, 8, 9]] } },
    { name: 'Four by four', in: { pattern: [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16]] } },
    { name: 'Wide and low', in: { pattern: [[1, 2, 3, 4, 5], [6, 7, 8, 9, 10]] } },
    { name: 'High and narrow', in: { pattern: [[1, 2], [3, 4], [5, 6], [7, 8], [9, 10]] } },
    { name: 'Four rows, five columns', in: { pattern: [[10, 11, 12, 13, 14], [20, 21, 22, 23, 24], [30, 31, 32, 33, 34], [40, 41, 42, 43, 44]] } },
    { name: 'All cells of one colour', in: { pattern: [[5, 5, 5], [5, 5, 5]] } },
  ],
  large: [150],
  random(r, n) {
    const rows = n ?? r.int(1, 5), cols = n ?? r.int(1, 5)
    return { pattern: r.list(rows, () => r.ints(cols, 0, n ? 99 : 30)) }
  },
  worst: (n) => ({ pattern: range(n).map((r) => range(n).map((c) => (r * 7 + c * 3) % 100)) }),
  approaches: [{ code: { js: `
function stitchOrder(pattern) {
  const rows = pattern.length, cols = pattern[0].length;
  const out = [];                                 //@ begin
  for (let d = 0; d < rows + cols - 1; d++) {
    const top = Math.max(0, d - cols + 1);        //@ ends
    const bottom = Math.min(d, rows - 1);         //@ ends
    if (d % 2 === 0) {
      for (let r = top; r <= bottom; r++) out.push(pattern[r][d - r]);   //@ down
    } else {
      for (let r = bottom; r >= top; r--) out.push(pattern[r][d - r]);   //@ up
    }
  }
  return out;                                     //@ end
}
` } }],
}
