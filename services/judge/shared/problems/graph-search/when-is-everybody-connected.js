// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const islands = (k) => (k === 1 ? '1 island' : `${k} islands`)
const FIRST = [[4, 5, 80], [0, 1, 20], [2, 5, 120], [1, 2, 30], [3, 0, 60], [3, 4, 90], [2, 3, 50]]
export default {
  level: 'medium',
  sections: ['binary-search', 'offline-methods'],
  call: {
    name: 'allConnected',
    takes: {
      n: { type: 'int', label: 'Islands', min: 1, max: 8000, most: 7 },
      banks: { type: 'int[][]', label: 'Sandbanks (between, and, second)', min: 0, max: 21600, least: 0, upTo: 20000, most: 9 },
    },
    gives: 'int',
    valid({ n, banks }) {
      if (banks.some((x) => x.length !== 3)) return 'Each sandbank needs two islands and a second, such as [0, 3, 40].'
      const far = banks.flatMap(([a, b]) => [a, b]).find((x) => x >= n)
      if (far !== undefined) return `There is no island ${far}. With ${islands(n)} the last one is ${n - 1}.`
      if (banks.some(([a, b]) => a === b)) return 'A sandbank has to join two different islands.'
      if (banks.some((x) => x[2] < 1)) return 'The first sandbank falls dry in second 1 or later.'
    },
  },
  examples: [
    { in: { n: 6, banks: FIRST }, out: 90, why: 'After 80 seconds every island has a dry sandbank, but 4 and 5 are still on their own. In second 90 the bank between 3 and 4 joins them to the rest.' },
    { in: { n: 4, banks: [[0, 1, 35], [1, 2, 10], [2, 0, 70]] }, out: -1, why: 'No sandbank leads to island 3, so nobody will ever walk there.' },
    { in: { n: 4, banks: [[2, 3, 45], [0, 3, 95], [0, 1, 45], [1, 2, 45]] }, out: 45, why: 'Three sandbanks fall dry in the same second, and together they are enough. The last one is not needed.' },
  ],
  cases: [
    { name: 'One island', in: { n: 1, banks: [] } },
    { name: 'Two islands and no sandbank', in: { n: 2, banks: [] } },
    { name: 'The last sandbank decides', in: { n: 4, banks: [[0, 1, 3], [1, 2, 6], [2, 3, 21600]] } },
    { name: 'Two banks between the same islands', in: { n: 3, banks: [[0, 1, 50], [1, 0, 12], [1, 2, 30], [2, 1, 8]] } },
    { name: 'Two groups that never meet', in: { n: 5, banks: [[0, 1, 5], [1, 2, 6], [2, 0, 7], [3, 4, 9]] } },
    { name: 'Late banks stand first in the list', in: { n: 4, banks: [[0, 1, 90], [2, 3, 80], [0, 2, 70], [1, 3, 20], [0, 3, 10], [1, 2, 60]] } },
    { name: 'Many rings before the last island', in: { n: 5, banks: [[0, 1, 1], [1, 2, 2], [0, 2, 3], [2, 3, 4], [0, 3, 5], [1, 3, 6], [3, 4, 40]] } },
    { name: 'A ring closes before the last island', in: { n: 4, banks: [[0, 1, 1], [0, 2, 2], [1, 2, 3], [2, 3, 9]] } },
    { name: 'All in the first second', in: { n: 5, banks: [[4, 0, 1], [0, 3, 1], [3, 1, 1], [1, 2, 1]] } },
  ],
  large: [20000],
  random(r, n) {
    const m = n || r.int(1, 9), size = n ? Math.max(2, Math.floor(n * 0.4)) : r.int(2, 6), whole = r.chance(n ? 1 : 0.8), banks = []
    for (let i = 1; whole && i < size && banks.length < m; i++) banks.push([i, r.int(0, i - 1)])
    const often = (a, b) => !n && banks.filter(([x, y]) => (x === a && y === b) || (x === b && y === a)).length > 1
    while (banks.length < Math.min(m, n ? m : size * (size - 1))) { const a = r.int(0, size - 1), k = r.int(0, size - 2), b = k >= a ? k + 1 : k; if (!often(a, b)) banks.push([a, b]) }
    return { n: size, banks: r.shuffle(banks).map(([a, b]) => [a, b, r.int(1, n ? 21600 : r.pick([12, 99]))]) }
  },
  worst(n) {
    const size = Math.max(2, Math.floor(n * 0.4)), banks = []
    for (let i = 0; i + 2 < size; i++) banks.push([i, i + 1])
    while (banks.length < n - 1) banks.push([banks.length % (size > 2 ? size - 2 : 1), Math.max(1, size - 2)])
    banks.push([0, size - 1])
    return { n: size, banks: banks.map(([a, b], i) => [a, b, i + 1]).reverse() }
  },
  approaches: [{ code: { js: `
function allConnected(n, banks) {
  const parent = Array.from({ length: n }, (_, i) => i); //@ begin
  let groups = n;                              //@ begin
  if (groups === 1) return 0;

  function top(island) {
    while (parent[island] !== island) {
      parent[island] = parent[parent[island]];
      island = parent[island];
    }
    return island;
  }

  const order = [...banks].sort((x, y) => x[2] - y[2]);
  for (const [a, b, second] of order) {        //@ next
    const x = top(a), y = top(b);              //@ tops
    if (x !== y) {
      parent[x] = y;                           //@ join
      groups--;                                //@ join
      if (groups === 1) return second;         //@ done
    }
  }
  return -1;                                   //@ never
}
` } }],
}
