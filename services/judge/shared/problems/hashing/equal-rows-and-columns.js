// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['matrices'],
  call: {
    name: 'twinLines',
    takes: { quilt: { type: 'int[][]', label: 'Colours of the patches', min: 1, max: 1000000, least: 1, upTo: 300, most: 5 } },
    gives: 'int',
    valid: ({ quilt }) => (quilt.every((row) => row.length === quilt.length) ? undefined : 'The quilt has to be square: each row needs as many patches as there are rows.'),
  },
  examples: [
    { in: { quilt: [[1, 2, 1, 3], [2, 2, 3, 1], [1, 2, 1, 3], [3, 1, 3, 2]] }, out: 3, why: 'Column 0 reads 1, 2, 1, 3. So do the rows 0 and 2, that makes two pairs. Column 3 reads 3, 1, 3, 2, like row 3.' },
    { in: { quilt: [[1, 11], [5, 1]] }, out: 0, why: 'Row 0 is 1, 11 and column 1 is 11, 1. The digits look alike in a row, but the colours are different.' },
    { in: { quilt: [[4, 4], [4, 4]] }, out: 4, why: 'Everything is equal. Each of the two rows is a twin of both columns.' },
  ],
  cases: [
    { name: 'A single patch', in: { quilt: [[8]] } },
    { name: 'One colour everywhere', in: { quilt: [[6, 6, 6], [6, 6, 6], [6, 6, 6]] } },
    { name: 'The same along the diagonal', in: { quilt: [[1, 2, 3], [2, 4, 5], [3, 5, 6]] } },
    { name: 'Two equal rows, two equal columns', in: { quilt: [[1, 1, 2], [1, 1, 2], [2, 2, 5]] } },
    { name: 'A row that is a column backwards', in: { quilt: [[1, 2], [3, 1]] } },
    { name: 'The same colours in another order', in: { quilt: [[1, 2, 3], [3, 1, 2], [2, 3, 1]] } },
    { name: 'Digits that run together', in: { quilt: [[12, 1], [8, 21]] } },
    { name: 'Large numbers that run together', in: { quilt: [[100, 100100], [7, 100]] } },
    { name: 'Twins far from the diagonal', in: { quilt: [[5, 1, 5], [9, 4, 1], [3, 2, 5]] } },
    { name: 'The largest numbers', in: { quilt: [[1000000, 999999], [999999, 1000000]] } },
  ],
  large: [60, 300],
  random(r, n) {
    if (!n) { const side = r.int(1, 5), kinds = r.int(1, 2); return { quilt: r.list(side, () => r.ints(side, 1, kinds)) } }
    // Ten kinds of lines that mirror each other, and a few patches that spoil a pair
    const base = r.list(10, () => r.ints(10, 1, 1000000)), kind = r.list(n, () => r.int(0, 9))
    const quilt = range(0, n).map((i) => range(0, n).map((j) => base[Math.min(kind[i], kind[j])][Math.max(kind[i], kind[j])]))
    for (let i = 0; i < 5; i++) quilt[r.int(0, n - 1)][r.int(0, n - 1)] = r.int(1, 1000000)
    return { quilt }
  },
  worst: (n) => ({ quilt: range(0, n).map(() => Array(n).fill(1000000)) }),
  approaches: [{ code: { js: `
function twinLines(quilt) {
  const rows = new Map();                        //@ begin
  for (const row of quilt) {
    const key = row.join(',');                   //@ note
    rows.set(key, (rows.get(key) ?? 0) + 1);     //@ note
  }
  let twins = 0;
  for (let c = 0; c < quilt.length; c++) {
    const key = quilt.map((row) => row[c]).join(',');   //@ column
    twins += rows.get(key) ?? 0;                 //@ look
  }
  return twins;                                  //@ end
}
` } }],
}
