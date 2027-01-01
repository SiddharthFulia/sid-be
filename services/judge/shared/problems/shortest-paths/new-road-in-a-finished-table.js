// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const towns = (n) => Array.from({ length: n }, (_, i) => i)
function tableOf(n, roads) {
  const far = towns(n).map((i) => towns(n).map((j) => (i === j ? 0 : Infinity)))
  for (const [a, b, km] of roads) if (km < far[a][b]) far[a][b] = far[b][a] = km
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) if (i !== k) for (let j = 0; j < n; j++) if (far[i][k] + far[k][j] < far[i][j]) far[i][j] = far[i][k] + far[k][j]
  return far
}
const roadsIn = (table) => {
  const n = table.length, roads = []
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (!towns(n).some((k) => k !== i && k !== j && table[i][k] + table[k][j] === table[i][j])) roads.push([i, j, table[i][j]])
  return roads
}
const FIRST = '0,3,7,9,15,18,3,0,4,6,12,15,7,4,0,2,8,11,9,6,2,0,6,9,15,12,8,6,0,3,18,15,11,9,3,0'
const map = (table, a, b, minutes, more = {}) => {
  const roads = roadsIn(table).filter(([p, q, old]) => !(minutes <= old && Math.min(a, b) === p && Math.max(a, b) === q))
  return { nodes: towns(table.length), edges: [...roads, [a, b, minutes]], ...(String(table) === FIRST ? { pos: [[0, 0], [0, 1.1], [1, 1.1], [2, 1.1], [2, 0], [3, 0]] } : {}), ...more }
}
export default {
  level: 'medium',
  call: {
    name: 'withNewRoad',
    takes: {
      table: { type: 'int[][]', label: 'Table so far', min: 0, max: 100000, least: 2, upTo: 200, most: 7 },
      a: { type: 'int', label: 'New road from', min: 0, max: 199, most: 6 },
      b: { type: 'int', label: 'New road to', min: 0, max: 199, most: 6 },
      minutes: { type: 'int', label: 'Its minutes', min: 1, max: 1000 },
    },
    gives: 'int[][]',
    valid({ table, a, b }) {
      const n = table.length, all = towns(n)
      if (table.some((row) => row.length !== n)) return `The table has ${n} rows, so each row needs ${n} numbers.`
      if (a >= n || b >= n) return `There is no town ${Math.max(a, b)}. With ${n} towns the last one is ${n - 1}.`
      if (a === b) return 'The new road joins two different towns.'
      for (const i of all) for (const j of all) {
        if (i === j ? table[i][j] !== 0 : table[i][j] < 1) return i === j ? `From ${i} to itself it takes 0 minutes.` : `From ${i} to ${j} it takes at least 1 minute.`
        if (table[i][j] !== table[j][i]) return `From ${i} to ${j} and back has to take the same time: ${table[i][j]} or ${table[j][i]}?`
      }
      for (const k of all) for (const i of all) for (const j of all) if (table[i][k] + table[k][j] < table[i][j]) return `The table is not right: from ${i} to ${j} it is quicker over ${k}.`
    },
  },
  examples: [
    {
      in: { table: [[0, 3, 7, 9, 15, 18], [3, 0, 4, 6, 12, 15], [7, 4, 0, 2, 8, 11], [9, 6, 2, 0, 6, 9], [15, 12, 8, 6, 0, 3], [18, 15, 11, 9, 3, 0]], a: 0, b: 4, minutes: 5 },
      out: [[0, 3, 7, 9, 5, 8], [3, 0, 4, 6, 8, 11], [7, 4, 0, 2, 8, 11], [9, 6, 2, 0, 6, 9], [5, 8, 8, 6, 0, 3], [8, 11, 11, 9, 3, 0]],
      why: 'Four pairs get quicker: 0 and 4, 0 and 5, 1 and 4, 1 and 5. From 1 to 5 it is now 3 to town 0, 5 on the new road and 3 more: 11, not 15.',
    },
    { in: { table: [[0, 5, 9, 14], [5, 0, 4, 9], [9, 4, 0, 5], [14, 9, 5, 0]], a: 3, b: 0, minutes: 2 }, out: [[0, 5, 7, 2], [5, 0, 4, 7], [7, 4, 0, 5], [2, 7, 5, 0]], why: 'From 0 to 2 the drive goes over the new road first and then from 3 to 2: 2 + 5 = 7. From 1 to 3 it uses the new road last: 5 + 2 = 7.' },
    { in: { table: [[0, 4, 6], [4, 0, 2], [6, 2, 0]], a: 2, b: 0, minutes: 9 }, out: [[0, 4, 6], [4, 0, 2], [6, 2, 0]], why: 'The new road takes 9 minutes, but over town 1 it is only 6. Nobody uses the road, and nothing changes.' },
  ],
  cases: [
    { name: 'Two towns', in: { table: [[0, 8], [8, 0]], a: 1, b: 0, minutes: 3 } },
    { name: 'Exactly as quick as before', in: { table: tableOf(4, [[0, 1, 2], [1, 2, 3], [2, 3, 4]]), a: 0, b: 3, minutes: 9 } },
    { name: 'Both ends in the middle of a chain', in: { table: tableOf(6, [[0, 1, 2], [1, 2, 7], [2, 3, 7], [3, 4, 7], [4, 5, 2]]), a: 4, b: 1, minutes: 3 } },
    { name: 'Across a ring', in: { table: tableOf(6, [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 4, 4], [4, 5, 4], [5, 0, 4]]), a: 5, b: 2, minutes: 1 } },
    { name: 'Between two far regions', in: { table: tableOf(7, [[0, 2, 1], [2, 4, 1], [4, 1, 800], [1, 3, 1], [3, 5, 1], [5, 6, 900]]), a: 0, b: 5, minutes: 6 } },
    { name: 'A road that nobody needs', in: { table: tableOf(5, [[0, 1, 1], [0, 2, 1], [0, 3, 1], [0, 4, 1]]), a: 3, b: 1, minutes: 1000 } },
    { name: 'From the end of a chain to its middle', in: { table: tableOf(5, [[4, 2, 6], [2, 0, 5], [0, 3, 5], [3, 1, 6]]), a: 1, b: 2, minutes: 2 } },
    { name: 'Only two towns, far apart', in: { table: [[0, 100000], [100000, 0]], a: 0, b: 1, minutes: 1 } },
  ],
  large: [50, 200],
  random(r, n = r.int(2, 6)) {
    const big = n > 7, roads = [], names = r.shuffle(towns(n))
    for (let i = 1; i < n; i++) roads.push([names[i], names[big ? r.int(Math.max(0, i - 4), i - 1) : r.int(0, i - 1)], r.int(1, big ? 90 : 9)])
    for (let t = 0; t < (big ? n : 2); t++) { const x = r.int(0, n - 1), y = r.int(0, n - 1); if (x !== y) roads.push([x, y, r.int(5, big ? 400 : 15)]) }
    const a = r.int(0, n - 1), b = (a + r.int(1, n - 1)) % n
    return { table: tableOf(n, roads), a, b, minutes: r.int(1, big ? 60 : 9) }
  },
  worst: (n) => ({ table: towns(n).map((i) => towns(n).map((j) => 3 * Math.abs(i - j))), a: 0, b: n - 1, minutes: 1 }),
  approaches: [{ code: { js: `
function withNewRoad(table, a, b, minutes) {
  const n = table.length;
  const next = table.map((row) => [...row]);         //@ begin
  for (let i = 0; i < n; i++) {                      //@ pair
    for (let j = i + 1; j < n; j++) {                //@ pair
      const there = table[i][a] + minutes + table[b][j];   //@ pair
      const back = table[i][b] + minutes + table[a][j];    //@ pair
      const best = Math.min(table[i][j], there, back);     //@ pair
      next[i][j] = best;                             //@ better
      next[j][i] = best;                             //@ better
    }
  }
  return next;                                       //@ end
}
` } }],
}
