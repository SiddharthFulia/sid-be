// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'quietestVillage',
    takes: {
      n: { type: 'int', label: 'Villages', min: 1, max: 100, most: 7 },
      paths: { type: 'int[][]', label: 'Paths (from, to, km)', min: 0, max: 100, least: 0, upTo: 1000, most: 10 },
      day: { type: 'int', label: 'Kilometres in a day', min: 1, max: 1000 },
    },
    gives: 'int',
    valid({ n, paths }) {
      const known = new Set()
      for (const path of paths) {
        if (path.length !== 3) return 'Each path needs two villages and its kilometres, such as [0, 3, 7].'
        const [a, b, km] = path, key = a < b ? `${a} ${b}` : `${b} ${a}`
        if (a >= n || b >= n) return `There is no village ${Math.max(a, b)}. With ${n} villages the last one is ${n - 1}.`
        if (a === b) return `A path leads from village ${a} to itself.`
        if (km < 1) return 'Each path is at least 1 km long.'
        if (known.has(key)) return `There are two paths between ${a} and ${b}. One is allowed.`
        known.add(key)
      }
    },
  },
  examples: [
    { in: { n: 6, paths: [[0, 1, 9], [0, 2, 3], [1, 2, 2], [1, 3, 8], [2, 4, 3], [3, 4, 8], [3, 5, 1], [4, 5, 4]], day: 5 }, out: 5, why: 'From 0, 3 and 5 two other villages can be reached in a day, from all others more. Of these three, 5 has the largest number.' },
    { in: { n: 4, paths: [[0, 1, 2], [1, 2, 2], [2, 3, 2], [3, 0, 7]], day: 4 }, out: 3, why: 'From 0 and 3 there are two others within 4 km, from 1 and 2 all three. The path of 7 km between 3 and 0 is too long.' },
    { in: { n: 3, paths: [[1, 2, 1]], day: 9 }, out: 0, why: 'No path leads to 0, so nobody can come to visit.' },
  ],
  cases: [
    { name: 'One village', in: { n: 1, paths: [], day: 1 } },
    { name: 'No paths', in: { n: 4, paths: [], day: 10 } },
    { name: 'Exactly a day’s walk', in: { n: 4, paths: [[3, 0, 5], [0, 1, 5], [1, 2, 6]], day: 5 } },
    { name: 'The detour is shorter', in: { n: 5, paths: [[4, 0, 10], [4, 3, 2], [3, 2, 2], [2, 0, 2], [0, 1, 3], [1, 3, 9]], day: 6 } },
    { name: 'Everything is within reach', in: { n: 4, paths: [[0, 1, 100], [1, 2, 100], [2, 3, 100]], day: 1000 } },
    { name: 'A long way over many villages', in: { n: 6, paths: [[0, 3, 3], [5, 1, 1], [5, 4, 1], [0, 1, 3], [1, 2, 5]], day: 6 } },
    { name: 'Several ways to the same village', in: { n: 7, paths: [[1, 3, 2], [4, 5, 3], [6, 5, 1], [6, 2, 1], [2, 0, 3], [4, 6, 6], [4, 0, 5], [5, 0, 8], [6, 1, 1], [3, 6, 4]], day: 11 } },
    { name: 'Long paths that nobody needs', in: { n: 4, paths: [[3, 2, 3], [0, 3, 1], [2, 1, 1], [2, 0, 6], [3, 1, 8]], day: 5 } },
    { name: 'A village in the middle', in: { n: 6, paths: [[5, 0, 2], [5, 1, 2], [5, 2, 2], [5, 3, 3], [5, 4, 3]], day: 4 } },
    { name: 'Two separate groups', in: { n: 6, paths: [[0, 1, 1], [1, 2, 1], [3, 4, 2], [4, 5, 2], [3, 5, 3]], day: 2 } },
  ],
  large: [30, 100],
  random(r, n = r.int(2, 6)) {
    const paths = [], known = new Set(), big = n > 7, m = big ? 10 * n : r.int(1, 9)
    for (let t = 0; t < (big ? 40 * n : 20) && paths.length < m; t++) {
      const a = r.int(0, n - 1), b = r.int(0, n - 1), key = Math.min(a, b) * 1000 + Math.max(a, b)
      if (a === b || known.has(key)) continue
      known.add(key)
      paths.push([a, b, r.int(1, big ? 100 : 9)])
    }
    return { n, paths, day: r.int(3, big ? 60 : 9) }
  },
  worst(n) {
    const paths = []
    for (let i = n - 1; i > 0; i--) paths.push([i - 1, i, 1])
    for (let jump = 2; paths.length < 3 * n && jump < n; jump++) for (let a = 0; a + jump < n && paths.length < 3 * n; a++) paths.push([a, a + jump, 100])
    return { n, paths, day: Math.min(1000, Math.ceil(n / 4)) }
  },
  approaches: [{ code: { js: `
function quietestVillage(n, paths, day) {
  const far = Array.from({ length: n }, () => Array(n).fill(Infinity));
  for (let i = 0; i < n; i++) far[i][i] = 0;         //@ begin
  for (const [a, b, km] of paths) {
    far[a][b] = km;                                  //@ begin
    far[b][a] = km;                                  //@ begin
  }

  for (let k = 0; k < n; k++) {                      //@ open
    for (let i = 0; i < n; i++) {                    //@ open
      for (let j = 0; j < n; j++) {                  //@ open
        far[i][j] = Math.min(far[i][j], far[i][k] + far[k][j]);   //@ open shorter
      }
    }
  }

  let best = 0, fewest = n;
  for (let i = 0; i < n; i++) {
    const count = far[i].filter((km) => km <= day).length - 1;    //@ count
    if (count <= fewest) {                           //@ end
      best = i;                                      //@ end
      fewest = count;                                //@ end
    }
  }
  return best;                                       //@ end
}
` } }],
}
