// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const all = (n) => Array.from({ length: n }, (_, i) => i)
export default {
  level: 'easy',
  sections: ['tree-techniques', 'advanced-graphs'],
  call: {
    name: 'isTree',
    takes: {
      n: { type: 'int', label: 'Chambers', min: 1, max: 50000, most: 8 },
      tunnels: { type: 'int[][]', label: 'Tunnels', min: 0, max: 49999, least: 0, upTo: 60000, most: 10 },
    },
    gives: 'bool',
    valid({ n, tunnels }) {
      if (tunnels.some((t) => t.length !== 2)) return 'Each tunnel needs two chambers, such as [0, 3].'
      const far = tunnels.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no chamber ${far}. With ${n} chambers the last one is ${n - 1}.`
      if (tunnels.some(([a, b]) => a === b)) return 'A tunnel joins two different chambers.'
    },
  },
  examples: [
    { in: { n: 6, tunnels: [[4, 1], [0, 1], [1, 3], [3, 5], [2, 3]] }, out: true, why: 'All six chambers hang together. Whichever tunnel falls in, some chamber is cut off, so none is there for nothing.' },
    { in: { n: 6, tunnels: [[0, 2], [2, 4], [4, 0], [1, 3], [3, 5]] }, out: false, why: 'Five tunnels again, but three of them form the circle 0, 2, 4. So 1, 3 and 5 are cut off from the rest.' },
    { in: { n: 4, tunnels: [[3, 1], [0, 2]] }, out: false, why: 'There is no circle, but also no way from 0 to 1.' },
    { in: { n: 4, tunnels: [[1, 0], [2, 1], [3, 2], [0, 3]] }, out: false, why: 'Every chamber can be reached, but between any two there are two ways: one on each side of the circle.' },
  ],
  cases: [
    { name: 'One chamber', in: { n: 1, tunnels: [] } },
    { name: 'Two chambers without a tunnel', in: { n: 2, tunnels: [] } },
    { name: 'Two tunnels between the same chambers', in: { n: 2, tunnels: [[0, 1], [1, 0]] } },
    { name: 'All tunnels lead to one chamber', in: { n: 8, tunnels: [[7, 0], [7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]] } },
    { name: 'A long row', in: { n: 7, tunnels: [[3, 4], [0, 1], [5, 6], [1, 2], [4, 5], [2, 3]] } },
    { name: 'The circle is far away from chamber 0', in: { n: 7, tunnels: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 4]] } },
    { name: 'Right number, one chamber cut off', in: { n: 5, tunnels: [[0, 1], [1, 2], [2, 0], [0, 3]] } },
    { name: 'A circle among those cut off', in: { n: 6, tunnels: [[0, 1], [2, 3], [3, 4], [4, 5], [5, 2]] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 8)) {
    const name = r.shuffle(all(n)), tunnels = []
    for (let i = 1; i < n; i++) { const j = r.int(Math.max(0, i - 40), i - 1); tunnels.push(r.chance(0.5) ? [name[i], name[j]] : [name[j], name[i]]) }
    const spoil = n < 3 ? 0 : r.int(0, 5)
    if (spoil === 1) tunnels.pop()
    if (spoil === 2 || spoil === 3) { const a = r.int(0, n - 1); tunnels.push([a, (a + r.int(1, n - 1)) % n]) }
    if (spoil === 3) tunnels.splice(r.int(0, n - 2), 1)
    return { n, tunnels: r.shuffle(tunnels) }
  },
  worst: (n) => ({ n, tunnels: Array.from({ length: n === 50000 ? 60000 : n - 1 }, (_, i) => (i < n - 1 ? [i, i + 1] : [i - n + 1, i - n + 9])) }),
  approaches: [{ code: { js: `
function isTree(n, tunnels) {
  if (tunnels.length !== n - 1) return false;        //@ begin count no

  const near = Array.from({ length: n }, () => []);
  for (const [a, b] of tunnels) {
    near[a].push(b);
    near[b].push(a);
  }
  const reached = new Set([0]);                      //@ start
  for (const chamber of reached) {                   //@ walk
    for (const other of near[chamber]) {             //@ walk
      reached.add(other);                            //@ new
    }
  }
  return reached.size === n;                         //@ end
}
` } }],
}
