// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const some = (k, one, many) => (k === 1 ? `1 ${one}` : `${k} ${many}`)
export default {
  level: 'easy',
  call: {
    name: 'bridgesToMove',
    takes: {
      n: { type: 'int', label: 'Tree houses', min: 1, max: 20000, most: 9 },
      bridges: { type: 'int[][]', label: 'Bridges', min: 0, max: 19999, least: 0, upTo: 20000, most: 10 },
    },
    gives: 'int',
    valid({ n, bridges }) {
      if (bridges.some((b) => b.length !== 2)) return 'Each bridge needs two houses, such as [0, 3].'
      const far = bridges.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no house ${far}. With ${n} houses the last one is ${n - 1}.`
      if (bridges.some(([a, b]) => a === b)) return 'A bridge needs two different houses.'
    },
  },
  examples: [
    { in: { n: 8, bridges: [[6, 5], [1, 0], [5, 4], [4, 3], [2, 1], [6, 3], [6, 4], [0, 2]] }, out: 2, why: 'The bridges from 4 to 6 and from 0 to 2 can be spared. Put up from 0 to 3 and from 0 to 7, they connect all houses.' },
    { in: { n: 5, bridges: [[0, 1], [1, 2], [0, 2]] }, out: -1, why: 'Five houses need at least four bridges, and there are only three.' },
    { in: { n: 4, bridges: [[1, 3], [3, 0], [0, 2]] }, out: 0, why: 'You can get everywhere already, so nothing has to be moved.' },
  ],
  cases: [
    { name: 'A single house', in: { n: 1, bridges: [] } },
    { name: 'Two houses, no bridge', in: { n: 2, bridges: [] } },
    { name: 'The same bridge three times', in: { n: 4, bridges: [[1, 2], [2, 1], [1, 2]] } },
    { name: 'More to spare than needed', in: { n: 5, bridges: [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]] } },
    { name: 'Three pairs and enough bridges', in: { n: 6, bridges: [[0, 1], [1, 0], [2, 3], [3, 2], [4, 5]] } },
    { name: 'One bridge too few', in: { n: 6, bridges: [[0, 1], [1, 2], [2, 0], [3, 4]] } },
    { name: 'A chain from the back', in: { n: 7, bridges: [[5, 6], [4, 5], [3, 4], [2, 3], [1, 2], [0, 1]] } },
    { name: 'The smallest number comes late', in: { n: 7, bridges: [[3, 6], [6, 2], [2, 5], [5, 1], [1, 4], [4, 0]] } },
    { name: 'Many houses without a bridge', in: { n: 9, bridges: [[5, 6], [6, 7], [7, 8], [8, 5], [5, 7], [6, 8], [5, 6], [7, 8]] } },
  ],
  large: [500, 20000],
  random(r, n) {
    const some = n ?? r.int(1, 9), few = Math.max(2, n ? n - 200 : r.int(2, Math.max(2, some)))
    if (some < 2) return { n: some, bridges: [] }
    const count = n ?? r.int(Math.max(0, some - 2), Math.min(10, some + 2))
    return { n: some, bridges: r.list(count, () => { const a = r.int(0, Math.min(few, some) - 1); return [a, (a + r.int(1, Math.min(few, some) - 1)) % Math.min(few, some)] }) }
  },
  worst(n) {
    const chain = Math.floor(n * 0.75)
    return { n, bridges: [...Array.from({ length: n - chain + 1 }, () => [0, 1]), ...Array.from({ length: chain - 1 }, (_, i) => [chain - 2 - i, chain - 1 - i])] }
  },
  approaches: [{ code: { js: `
function bridgesToMove(n, bridges) {
  if (bridges.length < n - 1) return -1;       //@ few no

  const parent = Array.from({ length: n }, (_, house) => house);   //@ begin

  function top(house) {
    while (parent[house] !== house) {
      parent[house] = parent[parent[house]];
      house = parent[house];
    }
    return house;
  }

  let groups = n;                              //@ begin
  for (const [a, b] of bridges) {
    const p = top(a), q = top(b);              //@ same
    if (p !== q) {                             //@ same
      parent[p] = q;                           //@ join
      groups--;                                //@ join
    }
  }
  return groups - 1;                           //@ end
}
` } }],
}
