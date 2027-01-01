// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const ends = ([a, b]) => [a, b]
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
export default {
  level: 'medium',
  call: {
    name: 'distanceTable',
    takes: {
      n: { type: 'int', label: 'Towns', min: 1, max: 150, most: 7 },
      roads: { type: 'int[][]', label: 'Roads (town, town, length)', min: 0, max: 1000, least: 0, upTo: 2000, most: 10 },
    },
    gives: 'int[][]',
    valid({ n, roads }) {
      if (roads.some((r) => r.length !== 3)) return 'Each road needs two towns and a length, such as [0, 3, 5].'
      const far = roads.flatMap(ends).find((x) => x >= n)
      if (far !== undefined) return `There is no town ${far}. With ${n} towns the last one is ${n - 1}.`
      if (roads.some(([a, b]) => a === b)) return 'A road joins two different towns.'
      if (roads.some((r) => r[2] < 1)) return 'Each road is at least 1 long.'
    },
  },
  examples: [
    { in: { n: 6, roads: [[0, 1, 4], [1, 2, 5], [2, 3, 7], [3, 4, 8], [4, 5, 3], [5, 0, 1], [1, 4, 9]] }, out: [[0, 4, 9, 12, 4, 1], [4, 0, 5, 12, 8, 5], [9, 5, 0, 7, 13, 10], [12, 12, 7, 0, 8, 11], [4, 8, 13, 8, 0, 3], [1, 5, 10, 11, 3, 0]], why: 'Between 1 and 4 there is a road of length 9, but over 0 and 5 it is only 4 + 1 + 3 = 8. So 8 stands in row 1, column 4, and also in row 4, column 1.' },
    { in: { n: 4, roads: [[0, 2, 3], [2, 0, 1]] }, out: [[0, -1, 1, -1], [-1, 0, -1, -1], [1, -1, 0, -1], [-1, -1, -1, 0]], why: 'Two roads join 0 and 2, and the shorter one counts. No road leads to 1 or 3.' },
  ],
  cases: [
    { name: 'One town', in: { n: 1, roads: [] } },
    { name: 'No roads', in: { n: 3, roads: [] } },
    { name: 'A chain in mixed order', in: { n: 6, roads: [[0, 5, 1], [5, 1, 1], [1, 4, 1], [4, 2, 1], [2, 3, 1]] } },
    { name: 'The direct road is never the best', in: { n: 4, roads: [[0, 1, 1], [1, 2, 1], [2, 3, 1], [0, 2, 9], [1, 3, 9], [0, 3, 9]] } },
    { name: 'The longer road named last', in: { n: 3, roads: [[0, 1, 2], [1, 2, 4], [0, 1, 7], [2, 1, 6]] } },
    { name: 'Two countries', in: { n: 6, roads: [[0, 3, 5], [3, 4, 2], [1, 5, 6], [5, 2, 1]] } },
    { name: 'A ring', in: { n: 7, roads: [[0, 1, 3], [1, 2, 3], [2, 3, 3], [3, 4, 3], [4, 5, 3], [5, 6, 3], [6, 0, 3]] } },
    { name: 'The longest roads', in: { n: 3, roads: [[2, 0, 1000], [1, 2, 1000]] } },
  ],
  large: [40, 150],
  random(r, n = r.int(2, 6)) {
    if (n > 7) return { n, roads: r.list(n > 100 ? 2000 : 3 * n, () => { const a = r.int(0, n - 1); return [a, (a + r.int(1, n - 1)) % n, r.int(1, 1000)] }) }
    const roads = []
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (roads.length < 9 && r.chance(0.55)) roads.push(r.chance(0.5) ? [a, b, r.int(1, 9)] : [b, a, r.int(1, 9)])
    return { n, roads: r.shuffle(roads) }
  },
  worst: (n) => ({ n, roads: Array.from({ length: n - 1 }, (_, i) => [n - 2 - i, n - 1 - i, 1 + (i % 9)]) }),
  approaches: [{ code: { js: `
function distanceTable(n, roads) {
  const far = Array.from({ length: n }, () => Array(n).fill(Infinity));   //@ begin
  for (let a = 0; a < n; a++) far[a][a] = 0;     //@ begin
  for (const [a, b, length] of roads) {          //@ begin
    if (length < far[a][b]) far[a][b] = far[b][a] = length;   //@ begin
  }

  for (let via = 0; via < n; via++) {            //@ via
    const onward = far[via];
    for (const row of far) {
      const way = row[via];
      if (way === Infinity) continue;
      for (let b = 0; b < n; b++) {
        if (way + onward[b] < row[b]) row[b] = way + onward[b];   //@ better
      }
    }
  }

  return far.map((row) => row.map((x) => (x === Infinity ? -1 : x)));   //@ end
}
` } }],
}
