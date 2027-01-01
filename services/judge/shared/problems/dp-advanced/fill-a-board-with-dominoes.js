// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['dp-grids'],
  call: {
    name: 'countFillings',
    takes: {
      rows: { type: 'int', label: 'Rows', min: 1, max: 200, most: 6 },
      cols: { type: 'int', label: 'Columns', min: 1, max: 10, most: 4 },
    },
    gives: 'int',
  },
  examples: [
    { in: { rows: 4, cols: 3 }, out: 11, why: 'In 9 of them no domino lies across the middle. In 2 of them two dominoes do.' },
    { in: { rows: 5, cols: 2 }, out: 8, why: 'A flat domino fills one row, two upright ones side by side fill two rows. 5 is a sum of ones and twos in 8 orders.' },
    { in: { rows: 3, cols: 3 }, out: 0, why: 'The board has 9 cells, and dominoes always cover an even number.' },
    { in: { rows: 1, cols: 4 }, out: 1, why: 'With one row all dominoes lie flat, one behind the other.' },
  ],
  cases: [
    { name: 'A single cell', in: { rows: 1, cols: 1 } },
    { name: 'One domino standing', in: { rows: 2, cols: 1 } },
    { name: 'One row, odd length', in: { rows: 1, cols: 5 } },
    { name: 'One long column', in: { rows: 30, cols: 1 } },
    { name: 'A count with six digits', in: { rows: 6, cols: 8 } },
    { name: 'A square board', in: { rows: 4, cols: 4 } },
    { name: 'Five rows, four columns', in: { rows: 5, cols: 4 } },
    { name: 'Wider than high', in: { rows: 3, cols: 8 } },
    { name: 'Six by six', in: { rows: 6, cols: 6 } },
    { name: 'Odd number of cells, larger', in: { rows: 5, cols: 5 } },
  ],
  large: [8, 200],
  random: (r, n) => (n ? { rows: r.int(Math.ceil(n * 0.7), n), cols: Math.min(n, r.pick([6, 8, 10])) } : { rows: r.int(1, 6), cols: r.int(1, 4) }),
  worst: (n) => ({ rows: n, cols: Math.min(n, 10) }),
  approaches: [{ code: { js: `
function countFillings(rows, cols) {
  const size = 1 << cols;
  let ways = Array(size).fill(0);
  ways[0] = 1;                                   //@ start
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const bit = 1 << col, beside = 2 << col;
      const after = Array(size).fill(0);
      for (let pattern = 0; pattern < size; pattern++) {
        const count = ways[pattern];
        if (count === 0) continue;
        if (pattern & bit) {                     //@ covered
          after[pattern ^ bit] += count;         //@ covered
        } else {
          if (row + 1 < rows) after[pattern | bit] += count;   //@ upright
          if (col + 1 < cols && !(pattern & beside)) {  //@ flat
            after[pattern | beside] += count;    //@ lay
          }
        }
      }
      ways = after.map((count) => count % 100000);   //@ next
    }
  }
  return ways[0];                                //@ end
}
` } }],
}
