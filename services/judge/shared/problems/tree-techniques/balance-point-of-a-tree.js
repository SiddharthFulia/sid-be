// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const linksOf = (roads) => { const links = range(0, roads.length + 1).map(() => []); for (const [a, b] of roads) { links[a]?.push(b); links[b]?.push(a) } return links }
function search(links, start) {
  const up = links.map(() => -1), order = [start], seen = new Set([start])
  for (const v of order) for (const w of links[v]) if (!seen.has(w)) { seen.add(w); up[w] = v; order.push(w) }
  return { up, order }
}
export default {
  level: 'medium',
  call: {
    name: 'postOffice',
    takes: { roads: { type: 'int[][]', label: 'Roads between villages', min: 0, max: 49999, least: 0, upTo: 49999, most: 9 } },
    gives: 'int',
    valid({ roads }) {
      const n = roads.length + 1
      if (roads.some((r) => r.length !== 2)) return 'Each road joins two villages.'
      if (roads.some((r) => r.some((v) => v >= n))) return `With ${n - 1} roads there are only the villages 0 to ${n - 1}.`
      if (search(linksOf(roads), 0).order.length < n) return 'Some village cannot be reached, or the roads make a round. There has to be exactly one way between any two villages.'
      return undefined
    },
  },
  examples: [
    { in: { roads: [[0, 6], [3, 0], [4, 6], [8, 3], [2, 4], [9, 4], [1, 2], [2, 5], [7, 2]] }, out: 4, why: 'Three roads leave village 4. Behind them lie 2, 1, 5 and 7, then 6, 0, 3 and 8, then only 9. That is 4, 4 and 1 out of 10. Village 2 has more roads, but behind one of them lie 6 villages.' },
    { in: { roads: [[0, 3], [3, 1], [1, 2]] }, out: 1, why: 'Four villages in a row: 0, 3, 1, 2. From 3 the postmen serve 1 and 2 villages, from 1 as well. Two is exactly half, so both fit, and 1 is the smaller number.' },
    { in: { roads: [[4, 0], [1, 4], [4, 2], [3, 4]] }, out: 4, why: 'All roads meet in village 4. Each postman serves a single village.' },
  ],
  cases: [
    { name: 'A single village', in: { roads: [] } },
    { name: 'Two villages', in: { roads: [[1, 0]] } },
    { name: 'Seven in a row, mixed numbers', in: { roads: [[0, 5], [5, 2], [2, 6], [6, 1], [1, 4], [4, 3]] } },
    { name: 'Eight in a row, two fit', in: { roads: [[0, 6], [6, 3], [3, 5], [5, 2], [2, 7], [7, 1], [1, 4]] } },
    { name: 'Two stars joined by a road', in: { roads: [[0, 5], [5, 1], [5, 2], [5, 4], [4, 3], [4, 6], [4, 7]] } },
    { name: 'A star at the end of a long road', in: { roads: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 9], [9, 5], [9, 6], [9, 7], [9, 8], [9, 10]] } },
    { name: 'A star with one long ray', in: { roads: [[3, 0], [3, 1], [3, 2], [4, 3], [5, 3], [3, 6], [6, 7], [7, 8], [8, 9]] } },
    { name: 'Six short roads near one end of a row', in: { roads: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [1, 7], [1, 8], [1, 9], [1, 10], [1, 11]] } },
    { name: 'Village 0 is the one', in: { roads: [[0, 1], [0, 2], [0, 3], [1, 4], [2, 5], [3, 6]] } },
    { name: 'One heavy branch at village 0', in: { roads: [[0, 1], [0, 2], [2, 3], [2, 4], [4, 5], [4, 6]] } },
    { name: 'Exactly half behind one road', in: { roads: [[0, 3], [3, 4], [3, 5], [4, 1], [4, 2]] } },
  ],
  large: [1000, 49999],
  random(r, n) {
    const count = n === undefined ? r.int(0, 9) : n, near = r.chance(0.6), names = r.shuffle(range(0, count + 1))
    return { roads: r.shuffle(r.list(count, (i) => { const pair = [names[r.int(near ? Math.max(0, i - 2) : 0, i)], names[i + 1]]; return r.chance(0.5) ? pair : pair.reverse() })) }
  },
  worst: (n) => ({ roads: range(0, n).map((i) => [i, i + 1]) }),
  approaches: [{ code: { js: `
function postOffice(roads) {
  const n = roads.length + 1, links = Array.from({ length: n }, () => []);
  for (const [a, b] of roads) {
    links[a].push(b);
    links[b].push(a);
  }
  const order = [0], up = Array(n).fill(-1);
  for (let i = 0; i < order.length; i++) {
    for (const w of links[order[i]]) {
      if (w === up[order[i]]) continue;
      up[w] = order[i];
      order.push(w);
    }
  }

  const size = Array(n).fill(1);              //@ begin
  for (let i = n - 1; i >= 0; i--) {
    const v = order[i];
    if (2 * size[v] === n) return Math.min(v, up[v]);   //@ twin
    if (2 * size[v] > n) {                    //@ found
      return v;                               //@ answer
    }
    size[up[v]] += size[v];                   //@ size
  }
}
` } }],
}
