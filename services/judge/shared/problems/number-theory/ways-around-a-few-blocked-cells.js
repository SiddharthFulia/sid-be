// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = ([r, c]) => `(${r}, ${c})`
export default {
  level: 'medium',
  sections: ['dp-grids'],
  call: {
    name: 'waysForTheWire',
    takes: {
      rows: { type: 'int', label: 'Rows', min: 1, max: 20000, most: 6 },
      cols: { type: 'int', label: 'Columns', min: 1, max: 20000, most: 6 },
      faulty: { type: 'int[][]', label: 'Faulty (row, column)', min: 0, max: 19999, least: 0, upTo: 500, most: 4 },
    },
    gives: 'int',
    valid({ rows, cols, faulty }) {
      if (faulty.some((point) => point.length !== 2)) return 'Each faulty point needs a row and a column, such as [1, 2].'
      const out = faulty.find(([r, c]) => r >= rows || c >= cols)
      if (out) return `There is no point ${name(out)}. The last row is ${rows - 1}, and the last column is ${cols - 1}.`
      if (faulty.some(([r, c]) => r + c === 0 || (r === rows - 1 && c === cols - 1))) return 'The first and the last point must not be faulty.'
      if (new Set(faulty.map(([r, c]) => r * cols + c)).size < faulty.length) return 'Name each faulty point only once.'
    },
  },
  examples: [
    { in: { rows: 4, cols: 5, faulty: [[1, 1], [2, 3]] }, out: 7, why: 'Without faulty points there are 35 ways. 28 of them touch at least one of the two points.' },
    { in: { rows: 3, cols: 3, faulty: [[1, 1]] }, out: 2, why: 'The point in the middle is faulty. So the wire has to go round it on one side or the other.' },
    { in: { rows: 2, cols: 4, faulty: [[1, 1], [0, 2]] }, out: 0, why: 'In the upper row the wire gets to column 1. There the next point on the right is faulty, and the one below as well.' },
    { in: { rows: 3, cols: 4, faulty: [] }, out: 10, why: 'All points work. 2 of the 5 steps go down, and they can be chosen in 5 · 4 / 2 = 10 ways.' },
  ],
  cases: [
    { name: 'Only one row', in: { rows: 1, cols: 6, faulty: [] } },
    { name: 'One row with a faulty point', in: { rows: 1, cols: 6, faulty: [[0, 3]] } },
    { name: 'Faulty points on two edges', in: { rows: 4, cols: 4, faulty: [[2, 0], [0, 2]] } },
    { name: 'Listed from the goal backwards', in: { rows: 5, cols: 5, faulty: [[3, 3], [2, 2], [1, 1]] } },
    { name: 'Three in one row, mixed up', in: { rows: 4, cols: 6, faulty: [[1, 4], [1, 0], [1, 2]] } },
    { name: 'Closed all the way across', in: { rows: 4, cols: 4, faulty: [[0, 3], [1, 2], [2, 1], [3, 0]] } },
    { name: 'The first and the last are the same', in: { rows: 1, cols: 1, faulty: [] } },
    { name: 'The number has six digits', in: { rows: 12, cols: 12, faulty: [[9, 10], [3, 4], [7, 8], [5, 2]] } },
  ],
  large: [12, 1000, 20000],
  random(r, n) {
    const rows = n ? r.int(n - (n >> 2), n) : r.int(1, 5), cols = n ? r.int(n - (n >> 2), n) : r.int(1, 5), all = new Map()
    const many = n ? Math.min(500, n >> 1) : r.int(0, 3)
    for (let i = 0; i < many; i++) {
      const point = [r.int(0, rows - 1), r.int(0, cols - 1)], at = point[0] * cols + point[1]
      if (at && at !== rows * cols - 1) all.set(at, point)
    }
    return { rows, cols, faulty: [...all.values()] }
  },
  worst(n) {
    const many = Math.min(500, n - 2), step = Math.floor((n - 1) / (many + 1))
    return { rows: n, cols: n, faulty: range(1, many + 1).map((i) => [i * step, i * step]).reverse() }
  },
  approaches: [{ code: { js: `
const P = 99991;

function power(base, exponent) {
  let result = 1;
  while (exponent > 0) {
    if (exponent % 2 === 1) result = result * base % P;
    base = base * base % P;
    exponent = Math.floor(exponent / 2);
  }
  return result;
}

function waysForTheWire(rows, cols, faulty) {
  const most = rows + cols, product = [1], undo = [];
  for (let i = 1; i <= most; i++) product[i] = product[i - 1] * i % P;
  undo[most] = power(product[most], P - 2);
  for (let i = most; i > 0; i--) undo[i - 1] = undo[i] * i % P;

  function between(a, b) {
    const down = b[0] - a[0], right = b[1] - a[1];
    if (right < 0) return 0;
    return product[down + right] * undo[down] % P * undo[right] % P;
  }

  const points = [...faulty].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  points.push([rows - 1, cols - 1]);         //@ sort
  const first = [];
  for (const here of points) {
    let left = between([0, 0], here);        //@ all
    first.forEach((ways, j) => {
      left = (left + P - ways * between(points[j], here) % P) % P;   //@ off
    });
    first.push(left);                        //@ note
  }
  return first[first.length - 1];            //@ end
}
` } }],
}
