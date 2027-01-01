// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const NO_WAY = 1000000
const nodesOf = (n) => Array.from({ length: n }, (_, i) => i)
const ends = ([a, b]) => [a, b]
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const steps = (way) => way.slice(1).map((b, i) => [way[i], b])
function tableOf(n, paths) {
  const dist = nodesOf(n).map((a) => nodesOf(n).map((b) => (a === b ? 0 : NO_WAY)))
  for (const [a, b, m] of paths) if (m < dist[a][b]) dist[a][b] = dist[b][a] = m
  return dist
}
export default {
  level: 'medium',
  call: {
    name: 'findRoutes',
    takes: {
      n: { type: 'int', label: 'Crossings', min: 1, max: 100, most: 6 },
      paths: { type: 'int[][]', label: 'Paths (from, to, minutes)', min: 0, max: 100, least: 0, upTo: 500, most: 10 },
      trips: { type: 'int[][]', label: 'Hikes (from, to)', min: 0, max: 99, least: 1, upTo: 500, most: 4 },
    },
    gives: 'int[][]',
    valid({ n, paths, trips }) {
      if (paths.some((p) => p.length !== 3)) return 'Each path needs two crossings and its minutes, such as [0, 3, 5].'
      if (trips.some((t) => t.length !== 2)) return 'Each hike needs a start and a goal, such as [0, 3].'
      const far = [...paths.flatMap(ends), ...trips.flat()].find((x) => x >= n)
      if (far !== undefined) return `There is no crossing ${far}. With ${n} crossings the last one is ${n - 1}.`
      if (paths.some(([a, b]) => a === b)) return 'A path joins two different crossings.'
      if (paths.some((p) => p[2] < 1)) return 'Every path takes at least 1 minute.'
    },
  },
  same(got, want, { n, paths, trips }) {
    if (!Array.isArray(got) || got.length !== trips.length || got.some((r) => !Array.isArray(r))) return false
    const direct = tableOf(n, paths)
    const long = (route) => steps(route).reduce((sum, [a, b]) => sum + (direct[a]?.[b] ?? NO_WAY), 0)
    return trips.every(([from, to], i) => {
      const mine = got[i]
      if (!want[i].length || !mine.length) return want[i].length === mine.length
      return mine[0] === from && mine.at(-1) === to && (from !== to || mine.length === 1) && long(mine) === long(want[i])
    })
  },
  examples: [
    { in: { n: 6, paths: [[0, 1, 9], [0, 3, 2], [3, 2, 3], [2, 1, 2], [3, 4, 8], [1, 4, 1], [4, 5, 3]], trips: [[0, 5], [4, 3], [2, 2]] }, out: [[0, 3, 2, 1, 4, 5], [4, 1, 2, 3], [2]], why: 'To 5 it is 2 + 3 + 2 + 1 + 3 = 11 minutes. Over the direct path from 0 to 1 it would be 13. The third hike begins where it ends.' },
    { in: { n: 4, paths: [[0, 1, 5], [2, 3, 1]], trips: [[1, 0], [0, 2]] }, out: [[1, 0], []], why: 'No way leads from 0 to 2, so the second route is empty.' },
    { in: { n: 4, paths: [[0, 1, 1], [1, 3, 2], [0, 2, 2], [2, 3, 1]], trips: [[0, 3]] }, out: [[0, 1, 3]], why: 'Over 1 and over 2 it takes 3 minutes. Both routes are right.' },
  ],
  cases: [
    { name: 'One crossing', in: { n: 1, paths: [], trips: [[0, 0]] } },
    { name: 'No paths', in: { n: 3, paths: [], trips: [[0, 2], [2, 1]] } },
    { name: 'A detour that is shorter', in: { n: 3, paths: [[0, 1, 9], [0, 2, 2], [2, 1, 3]], trips: [[0, 1], [1, 0]] } },
    { name: 'A quick first path into a long way', in: { n: 5, paths: [[0, 1, 1], [1, 4, 100], [0, 2, 3], [2, 3, 3], [3, 4, 3]], trips: [[0, 4], [4, 0], [1, 4]] } },
    { name: 'A long chain in mixed order', in: { n: 6, paths: [[0, 4, 1], [4, 2, 1], [2, 5, 1], [5, 1, 1], [1, 3, 1]], trips: [[0, 3], [3, 0], [4, 1]] } },
    { name: 'Two paths side by side', in: { n: 3, paths: [[0, 1, 8], [1, 0, 3], [1, 2, 4], [0, 2, 9]], trips: [[0, 2], [2, 0]] } },
    { name: 'The same hike twice', in: { n: 4, paths: [[0, 1, 2], [1, 2, 2], [2, 3, 2]], trips: [[3, 0], [3, 0], [0, 3]] } },
  ],
  large: [100],
  random(r, n = r.int(1, 6)) {
    const paths = []
    if (n > 6) {
      for (let i = 1; i < n; i++) paths.push([i, r.int(Math.max(0, i - 6), i - 1), r.int(1, 100)])
      while (paths.length < (n * n) / 20) { const a = r.int(0, n - 2), b = Math.min(n - 1, a + r.int(1, 7)); paths.push([a, b, r.int(1, 100)]) }
      return { n, paths: r.shuffle(paths), trips: r.list(Math.floor((n * n) / 20), () => [r.int(0, n - 1), r.int(0, n - 1)]) }
    }
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (paths.length < 9 && r.chance(0.55)) paths.push(r.chance(0.5) ? [a, b, r.int(1, 12)] : [b, a, r.int(1, 12)])
    return { n, paths: r.shuffle(paths), trips: r.list(r.int(1, 4), () => [r.int(0, n - 1), r.int(0, n - 1)]) }
  },
  worst(n) {
    const paths = []
    for (let i = 1; i < n; i++) paths.push([i - 1, i, 1])
    for (let i = 0; paths.length < (n * n) / 20 && n > 3; i++) { const a = i % (n - 2); paths.push([a, a + 2 + (i % (n - 2 - a)), 100]) }
    return { n, paths, trips: nodesOf(Math.ceil((n * n) / 20)).map((i) => (i % 2 ? [n - 1 - (i % 5) % n, 0] : [0, n - 1 - (i % 3) % n])) }
  },
  approaches: [{ code: { js: `
function findRoutes(n, paths, trips) {
  const NO_WAY = 1000000;
  const dist = Array.from({ length: n }, () => Array(n).fill(NO_WAY));
  const sign = Array.from({ length: n }, () => Array(n).fill(-1));
  for (let a = 0; a < n; a++) dist[a][a] = 0;    //@ begin
  for (const [x, y, minutes] of paths) {
    for (const [a, b] of [[x, y], [y, x]]) {
      if (minutes >= dist[a][b]) continue;       //@ begin
      dist[a][b] = minutes;                      //@ begin
      sign[a][b] = b;                            //@ begin
    }
  }

  for (let via = 0; via < n; via++) {            //@ via
    for (let a = 0; a < n; a++) {
      for (let b = 0; b < n; b++) {
        if (dist[a][via] + dist[via][b] < dist[a][b]) {   //@ copy
          dist[a][b] = dist[a][via] + dist[via][b];       //@ copy
          sign[a][b] = sign[a][via];             //@ copy
        }
      }
    }
  }

  return trips.map(([from, to]) => {
    if (dist[from][to] === NO_WAY) return [];    //@ empty
    const route = [from];                        //@ start
    while (route.at(-1) !== to) {                //@ follow
      route.push(sign[route.at(-1)][to]);        //@ follow
    }
    return route;                                //@ end
  });
}
` } }],
}
