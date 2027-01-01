// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const linksOf = (roads) => { const links = range(0, roads.length + 1).map(() => []); for (const [a, b] of roads) { links[a]?.push(b); links[b]?.push(a) } return links }
function search(links, start) {
  const far = links.map(() => -1), up = links.map(() => -1), order = [start]
  far[start] = 0
  for (let i = 0; i < order.length; i++) for (const w of links[order[i]]) if (far[w] < 0) { far[w] = far[order[i]] + 1; up[w] = order[i]; order.push(w) }
  return { far, up, order }
}
export default {
  level: 'hard',
  call: {
    name: 'walkedTogether',
    takes: { roads: { type: 'int[][]', label: 'Roads between villages', min: 0, max: 49999, least: 0, upTo: 49999, most: 7 } },
    gives: 'int[]',
    valid({ roads }) {
      const n = roads.length + 1
      if (roads.some((r) => r.length !== 2)) return 'Each road connects two villages.'
      if (roads.some((r) => r.some((v) => v >= n))) return `With ${n - 1} roads there are only the villages 0 to ${n - 1}.`
      if (search(linksOf(roads), 0).order.length < n) return 'Some village cannot be reached, or the roads form a circle. Exactly one way has to lead from each village to each other one.'
      return undefined
    },
  },
  examples: [
    { in: { roads: [[0, 2], [1, 0], [2, 4], [3, 2], [5, 4], [4, 6], [7, 2]] }, out: [14, 20, 10, 16, 12, 18, 18, 16], why: 'In village 2 the singers from 0, 3, 4 and 7 walk 1 kilometre each, those from 1, 5 and 6 walk 2. Together 4 + 6 = 10.' },
    { in: { roads: [[2, 0], [0, 3], [3, 1]] }, out: [4, 6, 6, 4], why: 'Four villages in a row: 2, 0, 3, 1. At an end it is 1 + 2 + 3, in the middle 1 + 1 + 2.' },
    { in: { roads: [[3, 0], [3, 1], [3, 2], [3, 4]] }, out: [7, 7, 7, 4, 7], why: 'Village 3 lies in the middle. From any other one it is 1 kilometre to 3 and 2 to each of the remaining three.' },
  ],
  cases: [
    { name: 'A single village', in: { roads: [] } },
    { name: 'Two villages', in: { roads: [[1, 0]] } },
    { name: 'Village 0 at the end of a row', in: { roads: [[0, 4], [4, 2], [2, 1], [1, 3]] } },
    { name: 'Village 0 in the middle', in: { roads: [[0, 1], [0, 2], [0, 3], [4, 0], [5, 0]] } },
    { name: 'A star at the end of a row', in: { roads: [[0, 1], [1, 2], [2, 3], [2, 4], [2, 5], [2, 6]] } },
    { name: 'Two equal halves', in: { roads: [[0, 1], [0, 2], [0, 3], [1, 4], [1, 5]] } },
    { name: 'A row of thirty', in: { roads: range(0, 29).map((i) => [i + 1, i]) } },
  ],
  large: [1000, 49999],
  random(r, n) {
    const small = n === undefined, count = small ? r.int(0, 7) : n, near = r.chance(0.5), names = r.shuffle(range(0, count + 1))
    return { roads: r.shuffle(r.list(count, (i) => { const pair = [names[r.int(near ? Math.max(0, i - 2) : 0, i)], names[i + 1]]; return r.chance(0.5) ? pair : pair.reverse() })) }
  },
  worst: (n) => ({ roads: range(0, n).map((i) => [i, i + 1]) }),
  approaches: [{ code: { js: `
function walkedTogether(roads) {
  const n = roads.length + 1, links = Array.from({ length: n }, () => []);
  for (const [a, b] of roads) {
    links[a].push(b);
    links[b].push(a);
  }
  const order = [0], up = Array(n).fill(-1);
  for (let i = 0; i < order.length; i++) {
    const v = order[i];
    for (const w of links[v]) {
      if (w === up[v]) continue;
      up[w] = v;
      order.push(w);
    }
  }

  const size = Array(n).fill(1), total = Array(n).fill(0);   //@ begin
  for (let i = n - 1; i > 0; i--) {
    size[up[order[i]]] += size[order[i]];       //@ count
  }
  for (let v = 1; v < n; v++) total[0] += size[v];   //@ first
  for (let i = 1; i < n; i++) {
    const v = order[i];
    total[v] = total[up[v]] - size[v] + (n - size[v]);   //@ move
  }
  return total;                                 //@ end
}
` } }],
}
