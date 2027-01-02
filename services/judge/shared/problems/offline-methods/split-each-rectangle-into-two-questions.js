// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['geometry'],
  call: {
    name: 'halfQuestions',
    takes: {
      fields: { type: 'int[][]', label: 'Fields: left, bottom, right, top', min: 0, max: 1000000, least: 1, upTo: 50000, most: 4 },
    },
    gives: 'int[][]',
    valid({ fields }) {
      for (const f of fields) {
        if (f.length !== 4) return 'Fields: each one needs four numbers, [left, bottom, right, top].'
        if (f[0] > f[2]) return `Fields: column ${f[0]} is not left of column ${f[2]}.`
        if (f[1] > f[3]) return `Fields: row ${f[1]} is not below row ${f[3]}.`
      }
    },
  },
  examples: [
    { in: { fields: [[3, 1, 6, 4], [0, 2, 2, 5], [7, 0, 9, 3], [2, 2, 6, 2]] }, out: [[1, 3, -1], [2, 0, -1], [2, 1, 1], [6, 0, 1], [6, 2, -1], [6, 3, 1], [9, 2, 1]], why: 'Field 0 has the columns 3 to 6. So it is the count up to 6 minus the count up to 2. Field 1 begins in column 0 and needs only one half question. At column 6 three of them meet, for the fields 0, 2 and 3.' },
    { in: { fields: [[5, 8, 5, 9]] }, out: [[4, 0, -1], [5, 0, 1]], why: 'The field is one column wide. Up to 5 minus up to 4 leaves just this column.' },
  ],
  hidden: [
    { name: 'The first column only', in: { fields: [[0, 0, 0, 0]] }, breaks: 'Asking about column −1. Nothing stands left of column 0, so there is only one half question.', catches: ['Asks about column -1 too'] },
    { name: 'One ends where the other begins', in: { fields: [[5, 0, 8, 2], [1, 0, 4, 2]] }, breaks: 'Letting the sign decide between equal edges. At column 4 field 0 comes first, although it is taken away there.', catches: ['Puts plus before minus', 'Takes the left column away too'] },
    { name: 'Higher than wide', in: { fields: [[2, 3, 4, 9]] }, breaks: 'Reading the four numbers in the wrong order. The right edge is the third one, and the 9 is a row.', catches: ['Takes the top row for the right edge'] },
    { name: 'From right to left', in: { fields: [[8, 1, 9, 1], [4, 1, 5, 1], [1, 1, 2, 1]] }, breaks: 'Returning the half questions field by field. The drone meets the last field first.', catches: ['Does not sort'] },
    { name: 'The same field twice', in: { fields: [[3, 2, 7, 6], [3, 2, 7, 6]] }, breaks: 'Keeping only one entry for each edge. Both fields want their own answer.' },
    { name: 'All begin at the edge', in: { fields: [[0, 1, 5, 2], [0, 3, 2, 4], [0, 0, 5, 9]] }, breaks: 'Entries for column −1, or a wrong order of equal right edges.', catches: ['Asks about column -1 too'] },
    { name: 'Largest size, side by side', size: 50000, make: (r, n) => ({ fields: range(0, n).map((i) => [20 * (n - 1 - i) + 11, 7, 20 * (n - 1 - i) + 20, 1000000]) }), want: ({ fields: { length: n } }) => range(0, n).flatMap((b) => [[20 * b + 10, n - 1 - b, -1], [20 * b + 20, n - 1 - b, 1]]), breaks: 'Going through all columns and asking every field there. A million columns and 50,000 fields are 50 billion looks.', catches: ['go-through-all-columns', 'Does not sort'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Going through all columns and asking every field there.', catches: ['go-through-all-columns', 'Puts plus before minus'] },
  ],
  random(r, size) {
    const far = size ? 1000000 : 9, pair = () => { const a = r.int(0, far), b = r.int(0, far); return [Math.min(a, b), Math.max(a, b)] }
    return { fields: r.list(size ?? r.int(1, 4), () => { const [left, right] = pair(), [bottom, top] = pair(); return [left, bottom, right, top] }) }
  },
  worst: (n) => ({ fields: range(0, n).map((i) => [(i * 37) % 500, 0, 500 + ((i * 71) % 499), 9]) }),
  approaches: [{ code: { js: `
function halfQuestions(fields) {
  const halves = [];                                  //@ begin
  fields.forEach(([left, , right], i) => {
    halves.push([right, i, 1]);                       //@ plus
    if (left > 0) halves.push([left - 1, i, -1]);     //@ minus
  });
  halves.sort((a, b) => a[0] - b[0] || a[1] - b[1]);  //@ sort
  return halves;                                      //@ end
}
` } }],
}
