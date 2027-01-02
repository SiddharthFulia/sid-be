// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k, from = 0) => Array.from({ length: Math.max(0, k - from) }, (_, i) => i + from)
const given = (rota) => rota.flatMap((row, i) => row.map((_, c) => [i, c]))
const right = (n, rota, table) => table.length === n && table.every((row) => Array.isArray(row) && row.length === n && row.every((v) => Number.isInteger(v) && v >= 1 && v <= n) && new Set(row).size === n) && upTo(n).every((c) => new Set(table.map((row) => row[c])).size === n) && rota.every((row, i) => row.every((v, c) => table[i][c] === v))
function corner(r, n, rows, days, tight = false) {
  const p = r.shuffle(upTo(tight ? rows : n)), q = r.shuffle(upTo(tight ? days : n)), z = r.shuffle(upTo(n + 1, 1))
  return { n, rota: upTo(rows).map((i) => upTo(days).map((c) => z[(p[i] + q[c]) % n])) }
}
function narrow(r, n) {
  const k = Math.min(n, (n >> 1) + 2), { rota } = corner(r, k, k, k), z = r.shuffle(upTo(n + 1, 1))
  return { n, rota: rota.map((row) => row.map((v) => z[v - 1])) }
}
function seldom(r, n) {
  const k = Math.min(n, (n >> 1) + 2), { rota } = corner(r, n, k, k), must = 2 * k - n
  for (const z of r.shuffle(upTo(n + 1, 1))) {
    const places = given(rota).filter(([i, c]) => rota[i][c] === z), was = rota.map((row) => [...row])
    let left = places.length
    for (const [i, c] of places) {
      if (left < must) break
      const free = upTo(n + 1, 1).filter((v) => v !== z && !rota[i].includes(v) && !rota.some((row) => row[c] === v))
      if (free.length) { rota[i][c] = r.pick(free); left-- }
    }
    if (left < must) return { n, rota }
    was.forEach((row, i) => { rota[i] = row })
  }
  return { n, rota }
}
export default {
  level: 'very hard',
  sections: ['matrices', 'backtracking'],
  call: {
    name: 'finishRota',
    takes: {
      n: { type: 'int', label: 'Tents, duties and days', min: 1, max: 100, most: 6 },
      rota: { type: 'int[][]', label: 'The list so far', min: 1, max: 100, least: 0, upTo: 100, most: 6 },
    },
    gives: 'int[][]',
    valid({ n, rota }) {
      if (rota.length > n) return `With n = ${n} there are only ${n} tents, so there cannot be ${rota.length} rows.`
      if (rota.some((row) => !row.length || row.length !== rota[0].length)) return 'All rows need the same length, and at least one duty.'
      if (rota.length && rota[0].length > n) return `The camp lasts only ${n} days.`
      if (rota.some((row) => row.some((v) => v > n))) return `There are only the duties 1 to ${n}.`
      if (rota.some((row) => new Set(row).size < row.length)) return 'A tent has the same duty twice.'
      if (rota.length && rota[0].some((_, c) => new Set(rota.map((row) => row[c])).size < rota.length)) return 'On one day two tents have the same duty.'
    },
  },
  same: (got, want, { n, rota }) => Array.isArray(got) && (want.length ? right(n, rota, got) : got.length === 0),
  examples: [
    { in: { n: 5, rota: [[5, 1, 2], [4, 3, 5], [2, 5, 4]] }, out: [[5, 1, 2, 3, 4], [4, 3, 5, 2, 1], [2, 5, 4, 1, 3], [1, 2, 3, 4, 5], [3, 4, 1, 5, 2]], why: 'The upper left corner is as it was, and every row and every column has the duties 1 to 5. If tent 1 took duty 1 on day 3, tent 2 would be stuck: it still needs 1 and 3, and tent 0 has 3 on that day.' },
    { in: { n: 4, rota: [[3, 1, 2], [1, 2, 3], [2, 3, 4]] }, out: [], why: 'Tents 0 and 1 both still need duty 4, and both have only day 3 left.' },
    { in: { n: 3, rota: [] }, out: [[1, 2, 3], [2, 3, 1], [3, 1, 2]], why: 'Nothing is fixed, so any list will do in which no duty repeats in a line.' },
  ],
  hidden: [
    { name: 'One tent, nothing fixed', in: { n: 1, rota: [] }, breaks: 'Reading the length of the first row although there is no row.' },
    { name: 'The list is full already', in: { n: 3, rota: [[2, 1, 3], [3, 2, 1], [1, 3, 2]] }, breaks: 'Asking for more places than a duty can have. Each stands there three times, and that is exactly what it takes.', catches: ['Asks for one place too many'] },
    { name: 'The first day of all tents', in: { n: 4, rota: [[1], [3], [2], [4]] }, breaks: 'Taking the first duty that fits. One column is complete, all rows are still open, and then a tent gets stuck.', catches: ['Takes the first duty that fits'] },
    { name: 'A duty that nobody has done yet', in: { n: 4, rota: [[1, 3], [3, 2], [2, 1]] }, breaks: 'Counting only the duties that stand in the corner. Duty 4 is not there, so three tents need it, and two days are left.', catches: ['Counts only duties that are in the corner', 'Never says that it is impossible'] },
    { name: 'Two tents, two days', in: { n: 3, rota: [[2, 3], [3, 2]] }, breaks: 'Overlooking duty 1, because it is not in the corner. Both tents need it on the only day that is left.', catches: ['Counts only duties that are in the corner'] },
    { name: 'One place too few', in: { n: 5, rota: [[1, 2, 3, 4], [2, 3, 4, 1], [3, 4, 5, 2]] }, breaks: 'Saying yes because nothing repeats so far. Duty 5 stands once, two places are needed.', catches: ['Never says that it is impossible'] },
    { name: 'Exactly as many as needed', in: { n: 4, rota: [[4, 2, 1], [2, 1, 3], [1, 3, 4]] }, breaks: 'Asking for one place more than necessary. Duties 2, 3 and 4 stand twice, and two is enough.', catches: ['Asks for one place too many'] },
    { name: 'Three tents, two days', in: { n: 5, rota: [[3, 1], [1, 2], [2, 3]] }, breaks: 'Filling one row after the other, even with the best pairs inside each row. The rows above take away what the third tent needs.', catches: ['Row by row, each with pairs'] },
    { name: 'Eight duties nobody has done', size: 20, make: (r, n) => narrow(r, n), want: () => [], breaks: 'Looking only at duties that stand in the corner. And trying everything: eight duties can be written down in endless ways before it is clear that they do not fit.', catches: ['try-and-go-back', 'Counts only duties that are in the corner', 'Never says that it is impossible'] },
    { name: 'Largest size, nothing fixed', size: 100, make: (r, n) => ({ n, rota: [] }), breaks: 'Trying and going back. The first rows are quickly filled, then the same dead ends come again and again.', catches: ['try-and-go-back', 'Takes the first duty that fits'] },
    { name: 'Largest size, only the first day', size: 100, make: (r, n) => corner(r, n, n, 1), breaks: 'Code that is slow when all rows are there already, but almost empty: 9,900 cells in 100 rows.', catches: ['try-and-go-back', 'Takes the first duty that fits'] },
    { name: 'Largest size, a quarter is fixed', size: 100, make: (r, n) => corner(r, n, n >> 1, n >> 1), breaks: 'Trying and going back, or taking the first duty that fits. In 7,500 empty cells one is stuck for sure.', catches: ['try-and-go-back'] },
    { name: 'Largest size, every place counts', size: 100, make: (r, n) => corner(r, n, Math.ceil(0.7 * n), Math.ceil(0.7 * n), true), breaks: 'Choosing any pairs at all. Many duties stand in the corner exactly 40 times, and those have to be done on each of the 30 days that are left.', catches: ['try-and-go-back', 'Row by row, each with pairs'] },
    { name: 'Largest size, one duty too seldom', size: 100, make: (r, n) => seldom(r, n), want: () => [], breaks: 'Trying everything before saying no. All duties but one stand often enough.', catches: ['try-and-go-back', 'Never says that it is impossible'] },
    { name: 'Largest size, 99 rows are there', size: 100, make: (r, n) => corner(r, n, n - 1, n), breaks: 'New rows that do not look at the columns. The last row is the only thing missing, and there is a single right one.', catches: ['Adds rows that are only shifted'] },
  ],
  random(r, n) {
    if (n) return corner(r, n, Math.ceil(0.6 * n), Math.ceil(0.6 * n))
    const size = r.int(1, 5), rows = r.int(0, size), long = r.int(1, size), rota = []
    for (let i = 0; i < rows; i++) {
      const row = []
      for (let c = 0; c < long; c++) { const free = upTo(size + 1, 1).filter((v) => !row.includes(v) && !rota.some((other) => other[c] === v)); if (free.length) row.push(r.pick(free)) }
      if (row.length < long) break
      rota.push(row)
    }
    return { n: size, rota }
  },
  approaches: [{ code: { js: `
function finishRota(n, rota) {
  const r = rota.length, s = r > 0 ? rota[0].length : 0, count = Array(n + 1).fill(0);
  for (const row of rota) for (const v of row) count[v]++;   //@ count
  for (let v = 1; v <= n; v++) {
    if (count[v] < r + s - n) return [];           //@ no
  }

  function fill(table, rows, filled) {
    const at = Array.from({ length: n }, () => Array(n + 1).fill(-1));
    for (let i = 0; i < rows; i++) {
      const there = new Set(table[i]);
      for (let v = 1; v <= n; v++) {
        if (there.has(v)) continue;
        let a = filled, b = filled, row = i, duty = v;
        while (table[i][a] > 0) a++;
        while (at[b][v] >= 0) b++;
        while (duty > 0) {
          const other = at[a][duty];
          table[row][a] = duty;                    //@ put
          at[b][duty] = other;
          at[a][duty] = row;
          if (other < 0) break;
          row = other;
          const moved = table[row][b];             //@ swap
          table[row][b] = duty;                    //@ swap
          table[row][a] = 0;                       //@ swap
          duty = moved;
        }
      }
    }
  }

  const turned = (table) => table.map((_, c) => table.map((row) => row[c]));
  let table = Array.from({ length: n }, (_, i) => {
    return Array.from({ length: n }, (_, c) => (i < r && c < s ? rota[i][c] : 0));
  });
  fill(table, r, s);
  table = turned(table);                           //@ turn
  fill(table, n, r);
  return turned(table);                            //@ end
}
` } }],
}
