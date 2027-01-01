// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
export default {
  level: 'easy',
  call: {
    name: 'routesWithStop',
    takes: {
      n: { type: 'int', label: 'Shops', min: 1, max: 100, most: 6 },
      paths: { type: 'int[][]', label: 'Paths (a, b, length)', min: 0, max: 1000, least: 0, upTo: 1000, most: 8 },
      orders: { type: 'int[][]', label: 'Orders (from, to, stop)', min: 0, max: 99, least: 1, upTo: 10000, most: 4 },
    },
    gives: 'int[]',
    valid({ n, paths, orders }) {
      for (const p of paths) {
        if (p.length !== 3) return 'Each path needs two shops and a length, such as [0, 1, 5].'
        if (p[0] >= n || p[1] >= n) return `There is no shop ${Math.max(p[0], p[1])}. With ${n} shops the last one is ${n - 1}.`
        if (p[0] === p[1]) return `A path leads from shop ${p[0]} to itself.`
        if (p[2] < 1) return 'A path is at least 1 long.'
      }
      for (const o of orders) {
        if (o.length !== 3) return 'Each order needs three shops: from, to and the stop.'
        if (Math.max(...o) >= n) return `There is no shop ${Math.max(...o)}. With ${n} shops the last one is ${n - 1}.`
      }
    },
  },
  examples: [
    { in: { n: 5, paths: [[0, 1, 4], [0, 2, 7], [1, 2, 2], [1, 3, 9], [2, 3, 5], [3, 4, 1]], orders: [[0, 4, 1], [0, 1, 3], [4, 4, 2]] }, out: [12, 18, 12], why: 'The first route is 0, 1, 2, 3, 4. The second one goes to 3 and then back to 1, which is 11 + 7. The third is a round trip from 4 to 2 and back.' },
    { in: { n: 4, paths: [[0, 1, 5], [2, 3, 5]], orders: [[0, 1, 2], [0, 0, 1]] }, out: [-1, 10], why: 'No path leads from 0 to shop 2. From 0 to 1 and back is no problem.' },
    { in: { n: 3, paths: [[0, 1, 3], [1, 2, 4]], orders: [[0, 2, 0], [1, 1, 1]] }, out: [7, 0], why: 'The stop may be the start itself, and then only the way from 0 to 2 counts. In the second order the courier is already there.' },
  ],
  cases: [
    { name: 'A single shop', in: { n: 1, paths: [], orders: [[0, 0, 0]] } },
    { name: 'No paths', in: { n: 3, paths: [], orders: [[0, 0, 0], [0, 1, 2]] } },
    { name: 'The stop is the goal', in: { n: 3, paths: [[0, 1, 2], [1, 2, 3]], orders: [[0, 2, 2], [2, 0, 0]] } },
    { name: 'The goal cannot be reached', in: { n: 4, paths: [[0, 1, 1], [2, 3, 1]], orders: [[0, 3, 1], [3, 0, 2], [0, 1, 0]] } },
    { name: 'A long path and a short way round', in: { n: 4, paths: [[0, 3, 1000], [0, 1, 2], [1, 2, 2], [2, 3, 2]], orders: [[0, 3, 0], [3, 3, 0]] } },
    { name: 'Two paths between the same shops', in: { n: 2, paths: [[0, 1, 5], [1, 0, 8]], orders: [[0, 1, 1], [0, 0, 1]] } },
    { name: 'The same order twice', in: { n: 4, paths: [[0, 1, 3], [1, 2, 3], [1, 3, 4]], orders: [[0, 2, 3], [0, 2, 3], [2, 0, 3]] } },
    { name: 'The stop is off the way', in: { n: 5, paths: [[0, 1, 2], [1, 2, 2], [1, 3, 5], [3, 4, 1]], orders: [[0, 2, 4], [2, 0, 3]] } },
    { name: 'Numbers against the order of the way', in: { n: 5, paths: [[0, 4, 1], [4, 3, 1], [3, 2, 1], [2, 1, 1]], orders: [[0, 1, 0], [1, 0, 4]] } },
  ],
  large: [20, 100],
  random(r, n = r.int(2, 6)) {
    const big = n > 8, paths = []
    if (big) { for (let i = 1; i < n; i++) paths.push([i, r.int(0, i - 1), r.int(1, 300)]); while (paths.length < 10 * n) { const a = r.int(0, n - 1), b = r.int(0, n - 1); if (a !== b) paths.push([a, b, r.int(1, 1000)]) } } else for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (paths.length < 8 && r.chance(0.5)) paths.push([a, b, r.int(1, 20)])
    return { n, paths: r.shuffle(paths), orders: r.list(big ? 100 * n : r.int(1, 4), () => [r.int(0, n - 1), r.int(0, n - 1), r.int(0, n - 1)]) }
  },
  worst: (n) => ({ n, paths: Array.from({ length: 10 * n }, (_, i) => [i % n, (i + 1 + Math.floor(i / n)) % n, 1 + Math.floor(i / n) * 7]).filter((p) => p[0] !== p[1]), orders: Array.from({ length: 100 * n }, (_, i) => [i % n, (i * 7 + 3) % n, (i * 3 + 1) % n]) }),
  approaches: [{ code: { js: `
function routesWithStop(n, paths, orders) {
  const table = Array.from({ length: n }, () => Array(n).fill(Infinity));   //@ begin
  for (let i = 0; i < n; i++) table[i][i] = 0;
  for (const [a, b, length] of paths) {
    table[a][b] = table[b][a] = Math.min(table[a][b], length);   //@ begin
  }

  for (let via = 0; via < n; via++) {             //@ via
    for (let a = 0; a < n; a++) {
      for (let b = 0; b < n; b++) {
        const over = table[a][via] + table[via][b];
        if (over < table[a][b]) table[a][b] = over;   //@ via
      }
    }
  }

  const routes = [];                              //@ ready
  for (const [a, b, stop] of orders) {
    const route = table[a][stop] + table[stop][b];   //@ add
    routes.push(route < Infinity ? route : -1);   //@ add
  }
  return routes;                                  //@ end
}
` } }],
}
