// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const nodesOf = (n) => Array.from({ length: n }, (_, i) => i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
export default {
  level: 'medium',
  sections: ['advanced-graphs'],
  call: {
    name: 'whoReachesWhom',
    takes: {
      n: { type: 'int', label: 'Huts', min: 1, max: 200, most: 7 },
      ways: { type: 'int[][]', label: 'Ways (from, to)', min: 0, max: 199, least: 0, upTo: 1000, most: 11 },
    },
    gives: 'int[][]',
    valid({ n, ways }) {
      if (ways.some((w) => w.length !== 2)) return 'Each way needs two huts, such as [0, 3].'
      const far = ways.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no hut ${far}. With ${n} huts the last one is ${n - 1}.`
      if (ways.some(([a, b]) => a === b)) return 'A way leads from one hut to another one.'
    },
  },
  examples: [
    { in: { n: 6, ways: [[5, 0], [0, 4], [4, 2], [2, 1], [1, 4], [1, 3], [5, 3]] }, out: [[1, 1, 1, 1, 1, 0], [0, 1, 1, 1, 1, 0], [0, 1, 1, 1, 1, 0], [0, 0, 0, 1, 0, 0], [0, 1, 1, 1, 1, 0], [1, 1, 1, 1, 1, 1]], why: 'From 0 you get to 4, then to 2, 1 and 3, but never up to 5. The huts 1, 2 and 4 lie on a circle, so their rows are the same. Nothing leads away from 3.' },
    { in: { n: 3, ways: [[0, 1], [2, 1]] }, out: [[1, 1, 0], [0, 1, 0], [0, 1, 1]], why: 'Both 0 and 2 lead to 1, but not to each other. No way can be used backwards.' },
  ],
  cases: [
    { name: 'One hut', in: { n: 1, ways: [] } },
    { name: 'No ways', in: { n: 4, ways: [] } },
    { name: 'One large circle', in: { n: 5, ways: [[0, 3], [3, 1], [1, 4], [4, 2], [2, 0]] } },
    { name: 'A chain in mixed order', in: { n: 6, ways: [[0, 5], [5, 2], [2, 4], [4, 3], [3, 1]] } },
    { name: 'A chain in order', in: { n: 6, ways: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]] } },
    { name: 'Two circles, one way between them', in: { n: 6, ways: [[0, 1], [1, 2], [2, 0], [3, 4], [4, 5], [5, 3], [4, 1]] } },
    { name: 'The same way twice', in: { n: 3, ways: [[2, 0], [2, 0], [0, 1]] } },
    { name: 'All lead to one hut', in: { n: 6, ways: [[0, 3], [1, 3], [2, 3], [4, 3], [5, 3]] } },
  ],
  large: [200],
  random(r, n = r.int(2, 6)) {
    if (n > 7) return { n, ways: r.list(5 * n, () => { const a = r.int(0, n - 2), b = r.int(a + 1, Math.min(n - 1, a + 20)); return a % 9 ? [a, b] : [b, a] }) }
    const ways = []
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (a !== b && ways.length < 9 && r.chance(0.3)) ways.push([a, b])
    return { n, ways: r.shuffle(ways) }
  },
  worst: (n) => ({ n, ways: nodesOf(n).flatMap((a) => nodesOf(Math.min(5, n - 1)).map((k) => [a, (a + k + 1) % n])) }),
  approaches: [{ code: { js: `
function whoReachesWhom(n, ways) {
  const words = Math.ceil(n / 32);
  const rows = Array.from({ length: n }, () => new Int32Array(words));
  const mark = (a, b) => { rows[a][b >> 5] |= 1 << (b & 31); };
  const has = (a, b) => (rows[a][b >> 5] >> (b & 31)) & 1;
  for (let a = 0; a < n; a++) mark(a, a);        //@ begin
  for (const [a, b] of ways) mark(a, b);         //@ begin

  for (let via = 0; via < n; via++) {            //@ via
    for (let a = 0; a < n; a++) {
      if (!has(a, via)) continue;                //@ via
      for (let k = 0; k < words; k++) rows[a][k] |= rows[via][k];   //@ or
    }
  }
  return rows.map((_, a) => Array.from({ length: n }, (_, b) => has(a, b)));   //@ end
}
` } }],
}
