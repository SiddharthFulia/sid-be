// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
export default {
  level: 'easy',
  call: {
    name: 'nextCable',
    takes: {
      n: { type: 'int', label: 'Houses', min: 1, max: 20000, most: 8 },
      cables: { type: 'int[][]', label: 'Cables (a, b, price)', min: 0, max: 100000, least: 0, upTo: 50000, most: 11 },
      lit: { type: 'int[]', label: 'Houses with light', min: 0, max: 19999, least: 0, upTo: 20000, most: 8 },
    },
    gives: 'int',
    valid({ n, cables, lit }) {
      for (const c of cables) {
        if (c.length !== 3) return 'Each cable needs two houses and a price, such as [0, 3, 7].'
        if (c[0] >= n || c[1] >= n) return `There is no house ${Math.max(c[0], c[1])}. With ${n} houses the last one is ${n - 1}.`
        if (c[0] === c[1]) return `A cable joins house ${c[0]} with itself.`
        if (c[2] < 1) return 'A price is at least 1.'
      }
      if (lit.some((h) => h >= n)) return `There is no house ${lit.find((h) => h >= n)}. With ${n} houses the last one is ${n - 1}.`
      if (new Set(lit).size < lit.length) return 'A house stands in the list of light twice.'
    },
  },
  examples: [
    { in: { n: 7, cables: [[3, 5, 2], [0, 1, 9], [2, 3, 7], [1, 2, 3], [5, 4, 7], [0, 3, 5], [4, 6, 4], [5, 6, 8]], lit: [0, 5, 3] }, out: 2, why: 'Cables 1, 2, 4 and 7 lead from light into the dark, for 9, 7, 7 and 8. Two cost 7, and 2 is the smaller number. Cable 0 is cheaper, but 3 and 5 both have light.' },
    { in: { n: 4, cables: [[0, 1, 6], [2, 3, 1]], lit: [1, 0] }, out: -1, why: 'One cable joins two houses with light, the other one two dark houses. Neither helps.' },
    { in: { n: 5, cables: [[4, 0, 5], [1, 2, 3], [3, 0, 4]], lit: [0] }, out: 2, why: 'House 0 is the second end of cable 2. That does not matter, because light runs both ways.' },
  ],
  cases: [
    { name: 'One house', in: { n: 1, cables: [], lit: [0] } },
    { name: 'Nobody has light', in: { n: 3, cables: [[0, 1, 4], [1, 2, 6]], lit: [] } },
    { name: 'All have light', in: { n: 3, cables: [[0, 1, 4], [1, 2, 6]], lit: [2, 0, 1] } },
    { name: 'Two cables between the same houses', in: { n: 2, cables: [[0, 1, 8], [1, 0, 3]], lit: [1] } },
    { name: 'All cables cost the same', in: { n: 5, cables: [[0, 1, 6], [3, 4, 6], [1, 2, 6], [4, 2, 6], [0, 4, 6]], lit: [0, 1] } },
    { name: 'Only the last cable fits', in: { n: 6, cables: [[0, 1, 1], [1, 2, 2], [3, 4, 1], [4, 5, 3], [2, 3, 100000]], lit: [0, 1, 2] } },
    { name: 'One dark house', in: { n: 5, cables: [[0, 1, 2], [1, 2, 2], [2, 0, 5], [3, 1, 9], [4, 0, 1], [0, 3, 8]], lit: [4, 2, 1, 0] } },
    { name: 'Light at the second end', in: { n: 4, cables: [[1, 2, 5], [3, 0, 4], [0, 1, 6], [2, 0, 4]], lit: [0] } },
  ],
  large: [2000, 20000],
  random(r, n = r.int(2, 7)) {
    const cables = [], big = n > 7, m = big ? Math.floor(2.5 * n) : r.int(1, 9), part = r.pick([0.25, 0.5, 0.7])
    for (let t = 0; cables.length < m && t < 5 * m; t++) { const a = r.int(0, n - 1), b = r.int(0, n - 1); if (a !== b && (big || !cables.some((c) => c.slice(0, 2).includes(a) && c.slice(0, 2).includes(b)))) cables.push([a, b, r.int(1, big ? 100000 : 9)]) }
    return { n, cables, lit: r.shuffle(upTo(n)).filter(() => r.chance(part)) }
  },
  worst: (n) => ({ n, cables: Array.from({ length: Math.floor(2.5 * n) }, (_, i) => [i % n, (i * 7 + 1) % n === i % n ? (i + 1) % n : (i * 7 + 1) % n, 100000 - i]), lit: upTo(n) }),
  approaches: [{ code: { js: `
function nextCable(n, cables, lit) {
  const light = Array(n).fill(0);                 //@ mark
  for (const house of lit) light[house] = 1;      //@ mark

  let best = -1;
  for (let i = 0; i < cables.length; i++) {
    const [a, b, price] = cables[i];
    if (light[a] === light[b]) continue;          //@ look skip
    if (best < 0 || price < cables[best][2]) best = i;   //@ price better
  }
  return best;                                    //@ end
}
` } }],
}
