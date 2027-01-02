// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'easy',
  sections: ['matrices'],
  call: {
    name: 'freeRuns',
    takes: { lot: { type: 'int[][]', label: 'Car park, 1 is free', min: 0, max: 1, least: 1, upTo: 200, most: 4, width: [1, 200] } },
    gives: 'int[][]',
  },
  examples: [
    { in: { lot: [[1, 1, 0, 1], [0, 1, 1, 1], [1, 1, 1, 0]] }, out: [[1, 2, 0, 1], [0, 1, 2, 3], [1, 2, 3, 0], [1, 1, 0, 1], [0, 2, 1, 2], [1, 3, 2, 0]], why: 'Rows 0 to 2 are the runs from the left, rows 3 to 5 the runs from above. In the second column of the car park three free places stand below each other, so the last one gets 3.' },
    { in: { lot: [[1, 1, 1]] }, out: [[1, 2, 3], [1, 1, 1]], why: 'There is only one row. From above every free place is alone.' },
    { in: { lot: [[0]] }, out: [[0], [0]], why: 'The only place is taken.' },
  ],
  hidden: [
    { name: 'One free place', in: { lot: [[1]] }, breaks: 'A first row or a first column that gets 0. The place itself counts.', catches: ['Gives the edge a 0'] },
    { name: 'A single column', in: { lot: [[1], [1], [0], [1]] }, breaks: 'Carrying the count from the end of one row to the beginning of the next. From the left each of them is alone.', catches: ['Carries the run into the next row'] },
    { name: 'More rows than columns', in: { lot: [[1, 1], [1, 0], [1, 1], [1, 1]] }, breaks: 'Exchanging rows and columns. Then the two tables stand in the wrong order, or the loops leave the grid.', catches: ['Gives the two tables in the wrong order'] },
    { name: 'A gap in the run', in: { lot: [[1, 1, 0, 1, 1]] }, breaks: 'Counting all free places so far. The run behind the gap begins with 1 again.', catches: ['Does not begin anew behind a taken place'] },
    { name: 'Taken places stay 0', in: { lot: [[1, 0], [1, 0], [1, 0]] }, breaks: 'Handing the number of the neighbour on through a taken place. It ends the run and has 0 itself.', catches: ['Hands the run on through a taken place'] },
    { name: 'Everything is taken', in: { lot: [[0, 0, 0], [0, 0, 0]] }, breaks: 'Adding one without looking at the place itself.' },
    { name: 'The same from both sides', in: { lot: [[1, 1], [1, 1]] }, breaks: 'Filling one table from the other one. They are mirrored here and still not equal.', catches: ['Gives the two tables in the wrong order'] },
    { name: 'Largest size, by chance', size: 200, make: 'random', breaks: 'Forgetting to begin anew in each row. Here almost every row begins in the middle of something.', catches: ['Carries the run into the next row', 'Does not begin anew behind a taken place'] },
    { name: 'Largest size, all free', size: 200, make: (r, n) => ({ lot: upTo(n).map(() => Array(n).fill(1)) }), want: ({ lot }) => [...lot.map((row) => row.map((_, c) => c + 1)), ...lot.map((row, k) => row.map(() => k + 1))], breaks: 'Runs as long as the car park. Counting back takes the most steps here.', catches: ['Gives the edge a 0', 'Carries the run into the next row'] },
    { name: 'One very wide row', size: 200, make: (r, n) => ({ lot: [r.list(n, () => (r.chance(0.97) ? 1 : 0))] }), breaks: 'Taking the number of rows for the number of columns.', catches: ['Does not begin anew behind a taken place'] },
  ],
  random(r, n) {
    const rows = n ?? r.int(1, 4), columns = n ?? r.int(1, 4), free = n ? 0.85 : r.pick([0.4, 0.7, 0.9])
    return { lot: r.list(rows, () => r.list(columns, () => (r.chance(free) ? 1 : 0))) }
  },
  worst: (n) => ({ lot: upTo(n).map(() => Array(n).fill(1)) }),
  approaches: [{ code: { js: `
function freeRuns(lot) {
  const left = lot.map((row) => row.map(() => 0));
  const above = lot.map((row) => row.map(() => 0));
  for (let r = 0; r < lot.length; r++) {
    for (let c = 0; c < lot[0].length; c++) {
      if (lot[r][c] === 0) continue;                       //@ look
      left[r][c] = 1 + (c > 0 ? left[r][c - 1] : 0);       //@ left
      above[r][c] = 1 + (r > 0 ? above[r - 1][c] : 0);     //@ up
    }
  }
  return [...left, ...above];                              //@ end
}
` } }],
}
