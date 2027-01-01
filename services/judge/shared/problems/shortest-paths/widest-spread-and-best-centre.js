// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const nodesOf = (n) => Array.from({ length: n }, (_, i) => i)
const mirrored = (n, f) => { const t = nodesOf(n).map(() => Array(n).fill(0)); for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) t[a][b] = t[b][a] = f(a, b); return t }
export default {
  level: 'easy',
  call: {
    name: 'spreadAndBase',
    takes: {
      table: { type: 'int[][]', label: 'Table of flying times', min: 0, max: 99, least: 1, upTo: 300, most: 7 },
    },
    gives: 'int[]',
    valid({ table }) {
      const n = table.length
      if (table.some((r) => r.length !== n)) return `The table has ${n} rows, so each row needs ${n} numbers.`
      for (let a = 0; a < n; a++) {
        if (table[a][a] !== 0) return `From village ${a} to itself it takes 0 minutes. Row ${a} says ${table[a][a]}.`
        for (let b = 0; b < a; b++) if (table[a][b] !== table[b][a]) return `${a} to ${b} takes ${table[a][b]} minutes, but ${b} to ${a} takes ${table[b][a]}. Both have to be the same.`
      }
    },
  },
  examples: [
    { in: { table: [[0, 2, 3, 9, 4], [2, 0, 2, 8, 5], [3, 2, 0, 7, 6], [9, 8, 7, 0, 5], [4, 5, 6, 5, 0]] }, out: [9, 4], why: 'The longest flight is the one between 0 and 3, 9 minutes. From village 4 no flight takes more than 6 minutes, from all others it is 7 or more.' },
    { in: { table: [[0, 7, 5], [7, 0, 5], [5, 5, 0]] }, out: [7, 2], why: 'From 2 both others are 5 minutes away. The base need not lie on the longest flight.' },
    { in: { table: [[0, 6], [6, 0]] }, out: [6, 0], why: 'Both villages are equally good, so take the one with the smaller number.' },
  ],
  cases: [
    { name: 'One village', in: { table: [[0]] } },
    { name: 'All equally far apart', in: { table: [[0, 4, 4, 4], [4, 0, 4, 4], [4, 4, 0, 4], [4, 4, 4, 0]] } },
    { name: 'A line of villages', in: { table: [[0, 1, 2, 3, 4], [1, 0, 1, 2, 3], [2, 1, 0, 1, 2], [3, 2, 1, 0, 1], [4, 3, 2, 1, 0]] } },
    { name: 'Two good bases', in: { table: [[0, 9, 8, 9], [9, 0, 5, 5], [8, 5, 0, 6], [9, 5, 6, 0]] } },
    { name: 'A good base early and late', in: { table: [[0, 3, 5, 5], [3, 0, 9, 4], [5, 9, 0, 5], [5, 4, 5, 0]] } },
    { name: 'Many close together, one far away', in: { table: [[0, 1, 1, 1, 30], [1, 0, 1, 1, 30], [1, 1, 0, 1, 30], [1, 1, 1, 0, 29], [30, 30, 30, 29, 0]] } },
    { name: 'The longest flight of all', in: { table: [[0, 99], [99, 0]] } },
  ],
  large: [300],
  random: (r, n = r.int(1, 6)) => ({ table: n > 7 ? mirrored(n, () => r.int(1, 99)) : mirrored(n, () => r.int(1, 12)) }),
  worst: (n) => ({ table: mirrored(n, (a, b) => 1 + Math.floor((98 * (b - a)) / n)) }),
  approaches: [{ code: { js: `
function spreadAndBase(table) {
  let spread = 0, base = 0, best = Infinity;
  table.forEach((row, a) => {
    let farthest = 0;
    for (const x of row) {                       //@ row
      if (x > farthest) farthest = x;            //@ row
    }
    if (farthest > spread) spread = farthest;    //@ spread
    if (farthest < best) {                       //@ base
      best = farthest;                           //@ base
      base = a;                                  //@ base
    }
  });
  return [spread, base];                         //@ end
}
` } }],
}
