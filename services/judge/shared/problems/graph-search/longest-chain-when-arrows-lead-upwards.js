// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const FIRST = [[5, 6], [1, 2], [3, 5], [2, 3], [0, 4], [4, 7], [0, 3], [2, 5]]
export default {
  level: 'easy',
  sections: ['dp-sequences'],
  call: {
    name: 'longestChain',
    takes: {
      n: { type: 'int', label: 'Inventions', min: 1, max: 5000, most: 8 },
      links: { type: 'int[][]', label: 'What builds on what (old, new)', min: 0, max: 4999, least: 0, upTo: 10000, most: 11 },
    },
    gives: 'int[]',
    valid({ n, links }) {
      if (links.some((x) => x.length !== 2)) return 'Each entry needs two inventions, such as [0, 3].'
      const far = links.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no invention ${far}. With ${n} inventions the last one is ${n - 1}.`
      const back = links.find(([a, b]) => a >= b)
      if (back) return `${back[1]} was not made after ${back[0]}, so it cannot build on it. The smaller number comes first.`
    },
  },
  examples: [
    { in: { n: 8, links: FIRST }, out: [1, 2, 3, 5, 6], why: '2 builds on 1, 3 on 2, 5 on 3 and 6 on 5. No chain has six inventions. The newest one, 7, is only at the end of a short chain: 0, 4, 7.' },
    { in: { n: 5, links: [[0, 4], [1, 4], [2, 4], [3, 4]] }, out: [0, 4], why: '4 builds on four others, but these do not build on each other. So 1, 4 or 2, 4 or 3, 4 would be right as well.' },
    { in: { n: 2, links: [] }, out: [0], why: 'Nothing builds on anything, so every chain has just one invention. 1 alone would be right too.' },
  ],
  cases: [
    { name: 'One invention', in: { n: 1, links: [] } },
    { name: 'All in one chain, listed backwards', in: { n: 6, links: [[4, 5], [3, 4], [2, 3], [1, 2], [0, 1]] } },
    { name: 'The chain ends before the last one', in: { n: 6, links: [[3, 4], [0, 1], [1, 3], [2, 5]] } },
    { name: 'The newest one builds on nothing', in: { n: 5, links: [[2, 3], [0, 2]] } },
    { name: 'The chain does not begin with 0', in: { n: 6, links: [[4, 5], [0, 5], [1, 3], [3, 4]] } },
    { name: 'A shortcut past every invention', in: { n: 5, links: [[0, 4], [0, 3], [3, 4], [0, 2], [2, 3], [0, 1], [1, 2]] } },
    { name: 'The same link twice', in: { n: 4, links: [[2, 3], [2, 3], [0, 2]] } },
    { name: 'Two chains of the same length', in: { n: 6, links: [[3, 5], [0, 2], [1, 3], [2, 4]] } },
    { name: 'Many sources, one of them is better', in: { n: 6, links: [[4, 5], [3, 5], [2, 5], [0, 3], [1, 5]] } },
  ],
  large: [400, 5000],
  random(r, n) {
    const size = n || r.int(2, 7), links = [], count = size > 1 ? (n ? 2 * size : r.int(1, size + 2)) : 0
    for (let k = 0; k < count; k++) { const a = r.int(0, size - 2); links.push([a, r.int(a + 1, Math.min(size - 1, a + (n ? 40 : 4)))]) }
    return { n: size, links: r.shuffle(links) }
  },
  worst: (n) => ({ n, links: [...upTo(n - 1).reverse().map((a) => [a, a + 1]), ...upTo(Math.max(0, n - 2)).reverse().map((a) => [a, a + 2])] }),
  same: (got, want, { links }) => {
    if (!Array.isArray(got) || got.length !== want.length) return false
    const there = new Set(links.map(String))
    return got.every((b, i) => (i ? there.has(`${got[i - 1]},${b}`) : Number.isInteger(b)))
  },
  approaches: [{ code: { js: `
function longestChain(n, links) {
  const newer = Array.from({ length: n }, () => []);
  for (const [a, b] of links) newer[a].push(b);

  const best = Array(n).fill(1);               //@ begin
  const before = Array(n).fill(-1);
  for (let a = 0; a < n; a++) {                //@ take
    for (const b of newer[a]) {
      if (best[a] + 1 > best[b]) {
        best[b] = best[a] + 1;                 //@ grow
        before[b] = a;                         //@ grow
      }
    }
  }

  let at = 0;
  for (let i = 1; i < n; i++) if (best[i] > best[at]) at = i;      //@ last
  const chain = [];
  while (at >= 0) {
    chain.push(at);                            //@ back
    at = before[at];                           //@ back
  }
  return chain.reverse();                      //@ back
}
` } }],
}
