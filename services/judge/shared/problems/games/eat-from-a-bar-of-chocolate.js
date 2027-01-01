// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const name = (shape) => shape.join('-')
export default {
  level: 'hard',
  call: {
    name: 'firstBite',
    takes: {
      rows: { type: 'int', label: 'Rows', min: 1, max: 8, most: 4 },
      columns: { type: 'int', label: 'Columns', min: 1, max: 8, most: 4 },
    },
    gives: 'int[]',
    valid: ({ rows, columns }) => (rows * columns > 1 ? undefined : 'A bar of a single piece is only the mustard. Give it at least two pieces.'),
  },
  examples: [
    { in: { rows: 3, columns: 3 }, out: [1, 1], why: 'The top row and the left column are left, like two arms of the same length. Whatever is eaten from one arm, you eat from the other. In the end only the mustard is left.' },
    { in: { rows: 2, columns: 4 }, out: [1, 3], why: 'Only one piece goes, and rows of 4 and 3 are left. After each bite of the other one you can make the lower row shorter by one again.' },
    { in: { rows: 1, columns: 3 }, out: [0, 1], why: 'With a single row you take everything except the mustard.' },
    { in: { rows: 4, columns: 3 }, out: [2, 1], why: 'Rows of 3, 3, 1 and 1 are left. There is no rule for this that you could see at once, it has to be tried.' },
  ],
  cases: [
    { name: 'Two pieces side by side', in: { rows: 1, columns: 2 } },
    { name: 'Two pieces, one below the other', in: { rows: 2, columns: 1 } },
    { name: 'A long row', in: { rows: 1, columns: 8 } },
    { name: 'A long column', in: { rows: 7, columns: 1 } },
    { name: 'Two short rows', in: { rows: 2, columns: 2 } },
    { name: 'Six rows of two pieces', in: { rows: 6, columns: 2 } },
    { name: 'Three rows of four', in: { rows: 3, columns: 4 } },
    { name: 'Three rows of five', in: { rows: 3, columns: 5 } },
    { name: 'Four rows of four', in: { rows: 4, columns: 4 } },
    { name: 'Five rows of three', in: { rows: 5, columns: 3 } },
  ],
  large: [6, 8],
  random(r, n = 4) {
    const least = n > 4 ? n - 3 : 1, rows = r.int(least, n), columns = r.int(least, n)
    return rows * columns > 1 ? { rows, columns } : { rows: 2, columns: 3 }
  },
  worst: (n) => ({ rows: Math.max(1, n - 1), columns: n }),
  approaches: [{ code: { js: `
function firstBite(rows, columns) {
  const known = new Map();

  function restAfter(shape, row, column) {
    const cut = shape.slice(row).map((x) => Math.min(x, column));
    return [...shape.slice(0, row), ...cut.filter((x) => x > 0)];
  }

  function goodBite(shape) {
    for (let row = 0; row < shape.length; row++) {
      for (let column = 0; column < shape[row]; column++) {
        if (row === 0 && column === 0) continue;                   // the mustard
        const rest = restAfter(shape, row, column);                //@ try
        if (!wins(rest)) return [row, column];                     //@ end
      }
    }
    return null;                                                   //@ lost
  }

  function wins(shape) {
    if (shape[0] === shape[shape.length - 1]) {                    // a whole bar
      return shape.length * shape[0] > 1;                          //@ bar
    }
    const key = shape.join("-");
    if (!known.has(key)) known.set(key, goodBite(shape) !== null);
    return known.get(key);
  }

  return goodBite(Array(rows).fill(columns));
}
` } }],
}
