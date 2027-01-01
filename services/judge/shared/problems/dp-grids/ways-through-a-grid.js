// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['matrices'],
  call: {
    name: 'countWays',
    takes: {
      rows: { type: 'int', label: 'Rows', min: 1, max: 25, most: 6 },
      cols: { type: 'int', label: 'Columns', min: 1, max: 25, most: 6 },
    },
    gives: 'long',
  },
  examples: [
    { in: { rows: 3, cols: 4 }, out: 10, why: 'Every way has three steps to the right and two down. They can be put in 10 different orders.' },
    { in: { rows: 1, cols: 6 }, out: 1, why: 'There is only one row, so the ant walks straight ahead.' },
    { in: { rows: 2, cols: 5 }, out: 5, why: 'The ant goes down once, and it can do so in any of the five columns.' },
  ],
  cases: [
    { name: 'Only one piece', in: { rows: 1, cols: 1 } },
    { name: 'One column', in: { rows: 6, cols: 1 } },
    { name: 'Two by two', in: { rows: 2, cols: 2 } },
    { name: 'Three by three', in: { rows: 3, cols: 3 } },
    { name: 'The first sample turned round', in: { rows: 4, cols: 3 } },
    { name: 'A square of five', in: { rows: 5, cols: 5 } },
    { name: 'Long and narrow', in: { rows: 3, cols: 6 } },
    { name: 'As large as a normal bar', in: { rows: 6, cols: 4 } },
  ],
  large: [20, 25],
  random: (r, n) => (n ? { rows: n - r.int(0, 3), cols: n - r.int(0, 3) } : { rows: r.int(1, 6), cols: r.int(1, 6) }),
  worst: (n) => ({ rows: n, cols: n }),
  approaches: [{ code: { js: `
function countWays(rows, cols) {
  const right = cols - 1;
  let ways = 1;                              //@ begin
  for (let k = 1; k < rows; k++) {
    ways = ways * (right + k) / k;           //@ put
  }
  return ways;                               //@ end
}
` } }],
}
