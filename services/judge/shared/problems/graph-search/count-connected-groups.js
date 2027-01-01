// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (xs) => (xs.length < 2 ? `${xs[0]}` : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`)
export default {
  level: 'medium',
  call: {
    name: 'countGroups',
    takes: {
      n: { type: 'int', label: 'Points', min: 1, max: 50000, most: 9 },
      links: { type: 'int[][]', label: 'Links', min: 0, max: 49999, least: 0, upTo: 100000, most: 11 },
    },
    gives: 'int',
    valid({ n, links }) {
      if (links.some((l) => l.length !== 2)) return 'Each link needs two points, such as [0, 3].'
      const far = links.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no point ${far}. With ${n} points the last one is ${n - 1}.`
    },
  },
  examples: [
    { in: { n: 7, links: [[0, 1], [2, 3], [4, 1], [3, 5], [0, 4]] }, out: 3, why: '0, 1 and 4 hang together, so do 2, 3 and 5. Point 6 has no link and is the third group.' },
    { in: { n: 4, links: [[0, 1], [1, 2], [2, 3]] }, out: 1, why: 'A chain is one group, although 0 and 3 are not linked directly.' },
    { in: { n: 3, links: [] }, out: 3, why: 'Without links every point is alone.' },
  ],
  cases: [
    { name: 'One point', in: { n: 1, links: [] } },
    { name: 'A link to itself', in: { n: 3, links: [[1, 1]] } },
    { name: 'The same link three times', in: { n: 4, links: [[2, 3], [3, 2], [2, 3]] } },
    { name: 'A ring', in: { n: 6, links: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]] } },
    { name: 'Two groups that meet late', in: { n: 8, links: [[0, 1], [2, 3], [4, 3], [1, 3], [5, 1], [0, 5], [2, 4]] } },
    { name: 'All linked to one', in: { n: 8, links: [[7, 0], [7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 9)) {
    const links = r.list(n > 9 ? n : r.int(0, Math.min(10, n + 2)), () => [r.int(0, n - 1), r.int(0, n - 1)])
    return { n, links }
  },
  worst: (n) => ({ n, links: Array.from({ length: 2 * n }, (_, i) => [(i * 7) % n, (i * 13 + 1) % n]) }),
  approaches: [{ code: { js: `
function countGroups(n, links) {
  const parent = Array.from({ length: n }, (_, i) => i);   //@ start
  const size = Array(n).fill(1);                           //@ start

  function top(x) {
    while (parent[x] !== x) {                              //@ climb
      parent[x] = parent[parent[x]];                       //@ climb
      x = parent[x];                                       //@ climb
    }
    return x;
  }

  let groups = n;                                          //@ start
  for (const [p, q] of links) {                            //@ link
    let a = top(p), b = top(q);                            //@ link
    if (a === b) continue;                                 //@ same
    if (size[a] < size[b]) [a, b] = [b, a];
    parent[b] = a;                                         //@ join
    size[a] += size[b];                                    //@ join
    groups--;                                              //@ join
  }
  return groups;                                           //@ end
}
` } }],
}
