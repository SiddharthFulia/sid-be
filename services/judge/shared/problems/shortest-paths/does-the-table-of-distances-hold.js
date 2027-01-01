// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const places = (n) => Array.from({ length: n }, (_, i) => i)
function tableOf(n, paths) {
  const far = places(n).map((i) => places(n).map((j) => (i === j ? 0 : Infinity)))
  for (const [a, b, m] of paths) if (m < far[a][b]) far[a][b] = far[b][a] = m
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) if (i !== k) for (let j = 0; j < n; j++) if (far[i][k] + far[k][j] < far[i][j]) far[i][j] = far[i][k] + far[k][j]
  return far
}
const put = (table, ...changes) => { for (const [i, j, x] of changes) table[i][j] = x; return table }
export default {
  level: 'easy',
  sections: ['matrices'],
  call: {
    name: 'couldBeRight',
    takes: { table: { type: 'int[][]', label: 'Table of minutes', min: 0, max: 1000, least: 1, upTo: 100, most: 7 } },
    gives: 'bool',
    valid({ table }) {
      const n = table.length
      if (table.some((row) => row.length !== n)) return `The table has ${n} rows, so each row needs ${n} numbers.`
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j && table[i][j] < 1) return `Between two different places such as ${i} and ${j} it takes at least 1 minute.`
    },
  },
  examples: [
    { in: { table: [[0, 4, 7, 7, 5], [4, 0, 3, 9, 9], [7, 3, 0, 6, 12], [7, 9, 6, 0, 2], [5, 9, 12, 2, 0]] }, out: false, why: 'From 2 to 4 the table says 12. But from 2 to 3 it takes 6 and from 3 to 4 only 2, so there is a walk of 8 minutes. Then 12 cannot be the shortest.' },
    { in: { table: [[0, 2, 5], [2, 0, 3], [5, 3, 0]] }, out: true, why: 'From 0 to 2 it takes 5 minutes, and over 1 it is 2 + 3 = 5 as well. That fits: a detour may be as long as the shortest walk, but not shorter.' },
    { in: { table: [[0, 6, 8], [6, 0, 5], [8, 4, 0]] }, out: false, why: 'From 1 to 2 it is 5 minutes, back from 2 to 1 it is 4. But every path can be walked in both directions, so both numbers have to be the same.' },
  ],
  cases: [
    { name: 'One place', in: { table: [[0]] } },
    { name: 'One place, but 3 minutes to itself', in: { table: [[3]] } },
    { name: 'A wrong number on the diagonal', in: { table: [[0, 5, 5], [5, 0, 5], [5, 5, 2]] } },
    { name: 'Different there and back', in: { table: [[0, 9, 7, 8], [9, 0, 8, 7], [7, 8, 0, 9], [8, 7, 6, 0]] } },
    { name: 'Two places that do not agree', in: { table: [[0, 1000], [999, 0]] } },
    { name: 'The detour goes over the last place', in: { table: [[0, 9, 4, 2], [9, 0, 8, 3], [4, 8, 0, 5], [2, 3, 5, 0]] } },
    { name: 'The detour goes over the first place', in: { table: [[0, 1, 6, 3], [1, 0, 7, 9], [6, 7, 0, 9], [3, 9, 9, 0]] } },
    { name: 'A single path from end to end', in: { table: tableOf(6, [[0, 1, 2], [1, 2, 4], [2, 3, 1], [3, 4, 5], [4, 5, 3]]) } },
    { name: 'One minute too much in a large round', in: { table: put(tableOf(7, [[0, 1, 3], [1, 2, 3], [2, 3, 3], [3, 4, 3], [4, 5, 3], [5, 6, 3], [6, 0, 3]]), [5, 1, 10], [1, 5, 10]) } },
    { name: 'All places equally far apart', in: { table: places(5).map((i) => places(5).map((j) => (i === j ? 0 : 1000))) } },
  ],
  large: [40, 100],
  random(r, n = r.int(2, 6)) {
    const big = n > 7, paths = [], names = r.shuffle(places(n))
    for (let i = 1; i < n; i++) paths.push([names[i], names[r.int(big ? Math.max(0, i - 6) : 0, i - 1)], r.int(1, big ? 20 : 9)])
    for (let t = 0; t < (big ? n : 3); t++) { const x = r.int(0, n - 1), y = r.int(0, n - 1); if (x !== y) paths.push([x, y, r.int(3, big ? 90 : 12)]) }
    const table = tableOf(n, paths), i = r.int(0, n - 1), j = (i + r.int(1, n - 1)) % n, x = Math.min(1000, table[i][j] + r.int(1, 5))
    const kind = r.int(1, 8)
    // Half of the tables stay right. The others get one mistake: too much in both directions or in one, or on the diagonal
    return { table: kind <= 4 ? table : kind <= 6 ? put(table, [i, j, x], [j, i, x]) : kind === 7 ? put(table, [i, j, x]) : put(table, [i, i, r.int(1, 9)]) }
  },
  worst: (n) => ({ table: places(n).map((i) => places(n).map((j) => (i === j ? 0 : Math.min(i, j) >= n / 2 && Math.abs(i - j) === 1 ? 1 : Math.max(2, Math.min(n, 1000))))) }),
  approaches: [{ code: { js: `
function couldBeRight(table) {
  const n = table.length;                            //@ begin
  for (let i = 0; i < n; i++) {
    if (table[i][i] !== 0) return false;             //@ zero not-zero
    for (let j = i + 1; j < n; j++) {
      if (table[i][j] !== table[j][i]) return false;   //@ same not-same
    }
  }

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {                //@ pair
      for (let k = 0; k < n; k++) {                  //@ detour
        if (table[i][k] + table[k][j] < table[i][j]) {   //@ detour
          return false;                              //@ found
        }
      }
    }
  }
  return true;                                       //@ end
}
` } }],
}
