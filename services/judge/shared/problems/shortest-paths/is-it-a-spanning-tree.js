// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const ends = ([a, b]) => [a, b]
export default {
  level: 'easy',
  sections: ['tree-techniques', 'graph-search'],
  call: {
    name: 'cableForPlan',
    takes: {
      n: { type: 'int', label: 'Lamps', min: 1, max: 10000, most: 8 },
      cables: { type: 'int[][]', label: 'Cables (lamp, lamp, metres)', min: 0, max: 9999, least: 0, upTo: 20000, most: 10 },
    },
    gives: 'int',
    valid({ n, cables }) {
      if (cables.some((c) => c.length !== 3)) return 'Each cable needs two lamps and its metres, such as [0, 3, 5].'
      const far = cables.flatMap(ends).find((x) => x >= n)
      if (far !== undefined) return `There is no lamp ${far}. With ${n} lamps the last one is ${n - 1}.`
      if (cables.some(([a, b]) => a === b)) return 'A cable joins two different lamps.'
      if (cables.some((c) => c[2] < 1 || c[2] > 100)) return 'Each cable has 1 to 100 metres.'
    },
  },
  examples: [
    { in: { n: 7, cables: [[0, 2, 4], [5, 1, 3], [2, 5, 6], [2, 3, 2], [3, 6, 5], [4, 6, 1]] }, out: 21, why: 'Power gets from 0 to 2, from there over 5 to 1 and over 3 and 6 to 4. There is no ring, so the answer is 4 + 3 + 6 + 2 + 5 + 1 = 21.' },
    { in: { n: 6, cables: [[0, 1, 4], [1, 2, 3], [2, 0, 5], [4, 3, 2], [1, 3, 6]] }, out: -1, why: 'Five cables for six lamps is the right number. But 0, 1 and 2 form a ring, and lamp 5 stays dark.' },
    { in: { n: 4, cables: [[0, 1, 2], [0, 2, 2], [0, 3, 2], [2, 3, 1]] }, out: -1, why: 'All lamps get power, but 0, 2 and 3 form a ring. One of its cables could be left out.' },
  ],
  cases: [
    { name: 'One lamp, no cable', in: { n: 1, cables: [] } },
    { name: 'Two lamps, no cable', in: { n: 2, cables: [] } },
    { name: 'The same cable twice', in: { n: 4, cables: [[0, 1, 5], [1, 0, 5], [2, 3, 1]] } },
    { name: 'A ring at the socket', in: { n: 7, cables: [[0, 1, 2], [1, 2, 2], [2, 0, 2], [3, 4, 2], [4, 5, 2], [5, 6, 2]] } },
    { name: 'Nothing leaves the socket', in: { n: 5, cables: [[1, 2, 3], [2, 3, 3], [3, 4, 3]] } },
    { name: 'A ring away from the socket', in: { n: 5, cables: [[0, 1, 1], [2, 3, 1], [3, 4, 1], [4, 2, 1]] } },
    { name: 'All cables at one lamp', in: { n: 5, cables: [[4, 0, 100], [4, 1, 100], [4, 2, 100], [4, 3, 100]] } },
    { name: 'A chain, the last cable first', in: { n: 6, cables: [[4, 5, 1], [3, 4, 2], [2, 3, 3], [1, 2, 4], [0, 1, 5]] } },
    { name: 'Two pieces without a ring', in: { n: 6, cables: [[0, 1, 2], [1, 2, 2], [3, 4, 2], [4, 5, 2]] } },
    { name: 'One cable too many at the end', in: { n: 4, cables: [[0, 1, 3], [1, 2, 3], [2, 3, 3], [3, 0, 3]] } },
  ],
  large: [1000, 10000],
  random(r, n = r.int(1, 7)) {
    const cables = r.shuffle(Array.from({ length: n - 1 }, (_, i) => (r.chance(0.5) ? [i + 1, r.int(0, i), r.int(1, n > 8 ? 100 : 9)] : [r.int(0, i), i + 1, r.int(1, n > 8 ? 100 : 9)])))
    if (n < 3 || n > 8 || r.chance(0.55)) return { n, cables }
    const more = () => { const a = r.int(0, n - 1); return [a, (a + r.int(1, n - 1)) % n, r.int(1, 9)] }
    const how = r.int(1, 3)
    if (how !== 1) cables.pop()
    if (how !== 2) cables.push(more())
    return { n, cables }
  },
  worst: (n) => ({ n, cables: [...Array.from({ length: n - 1 }, (_, i) => [n - 1 - i, n - 2 - i, 100]), ...Array.from({ length: Math.max(0, 20000 - n + 1) }, (_, i) => [i % (n - 1), n - 1, 1])].slice(0, n === 10000 ? 20000 : n - 1) }),
  approaches: [{ code: { js: `
function cableForPlan(n, cables) {
  const parent = Array.from({ length: n }, (_, i) => i);   //@ begin
  let groups = n;                                //@ begin

  function top(x) {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  }

  let total = 0;
  for (const [p, q, metres] of cables) {
    const a = top(p), b = top(q);                //@ next
    if (a === b) return -1;                      //@ ring
    parent[a] = b;                               //@ join
    groups--;                                    //@ join
    total += metres;                             //@ join
  }
  return groups === 1 ? total : -1;              //@ end
}
` } }],
}
