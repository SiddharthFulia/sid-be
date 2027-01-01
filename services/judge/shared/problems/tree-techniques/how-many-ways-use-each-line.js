// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`
const linksOf = (strings) => { const links = range(0, strings.length + 1).map(() => []); strings.forEach(([a, b], i) => { links[a]?.push([b, i]); links[b]?.push([a, i]) }); return links }
export default {
  level: 'medium',
  call: {
    name: 'talksOnStrings',
    takes: { strings: { type: 'int[][]', label: 'Strings', min: 0, max: 19999, least: 0, upTo: 19999, most: 7 } },
    gives: 'int[]',
    valid({ strings }) {
      const n = strings.length + 1
      if (strings.some((s) => s.length !== 2)) return 'Each string joins two children.'
      if (strings.some((s) => s.some((v) => v >= n))) return `With ${many(n - 1, 'string')} there are only the children 0 to ${n - 1}.`
      const links = linksOf(strings), seen = new Set([0]), order = [0]
      for (const v of order) for (const [w] of links[v]) if (!seen.has(w)) { seen.add(w); order.push(w) }
      if (order.length < n) return 'The strings form a circle somewhere, or leave out a child. Exactly one way has to lead from each child to each other one.'
      return undefined
    },
  },
  examples: [
    { in: { strings: [[4, 0], [0, 2], [5, 0], [1, 4], [3, 1]] }, out: [9, 5, 5, 8, 5], why: 'Cut the string between child 4 and child 0. Then 4, 1 and 3 are on one side, 0, 2 and 5 on the other. Each of the three talks with each of the other three over this string, and that makes 9 talks.' },
    { in: { strings: [[1, 0], [1, 2], [2, 3]] }, out: [3, 4, 3], why: 'Four children in a row. The string in the middle has two on each side: 2 · 2 = 4 talks. An outer one has a single child behind it, and that child talks with the 3 others.' },
    { in: { strings: [[2, 0], [2, 1], [3, 2], [2, 4]] }, out: [4, 4, 4, 4], why: 'Child 2 is in the middle. Each outer child has 4 talks, and all of them go over its only string.' },
  ],
  cases: [
    { name: 'A single child', in: { strings: [] } },
    { name: 'Two children', in: { strings: [[1, 0]] } },
    { name: 'Two groups, one string between them', in: { strings: [[0, 1], [0, 2], [0, 3], [3, 4], [3, 5]] } },
    { name: 'A row, numbered from the middle outwards', in: { strings: [[0, 1], [2, 0], [1, 3], [4, 2], [3, 5]] } },
    { name: 'Child 0 at the far end', in: { strings: [[4, 2], [1, 3], [2, 1], [0, 4]] } },
    { name: 'Many children around a short row', in: { strings: [[0, 1], [1, 2], [2, 3], [2, 4], [2, 5], [6, 1]] } },
    { name: 'One arm is longer than the others', in: { strings: [[0, 1], [0, 2], [1, 3], [0, 4], [1, 5], [4, 6]] } },
    { name: 'A row of thirty', in: { strings: range(0, 29).map((i) => [i + 1, i]) } },
    { name: 'Everybody has two further out', in: { strings: range(1, 31).map((i) => [(i - 1) >> 1, i]) } },
  ],
  large: [300, 19999],
  random(r, n) {
    const small = n === undefined, count = small ? r.int(0, 7) : n, near = r.chance(0.5), names = r.shuffle(range(0, count + 1))
    return { strings: r.shuffle(r.list(count, (i) => { const pair = [names[r.int(near ? Math.max(0, i - 2) : 0, i)], names[i + 1]]; return r.chance(0.5) ? pair : pair.reverse() })) }
  },
  worst: (n) => ({ strings: range(0, n).map((i) => [i, i + 1]) }),
  approaches: [{ code: { js: `
function talksOnStrings(strings) {
  const n = strings.length + 1, links = Array.from({ length: n }, () => []);
  strings.forEach(([a, b], i) => {
    links[a].push([b, i]);
    links[b].push([a, i]);
  });

  const known = Array(n).fill(1);                 //@ begin
  const silent = links.map((list) => list.length);
  const talks = Array(n - 1).fill(0), ready = [];
  for (let v = 0; v < n; v++) if (silent[v] === 1) ready.push(v);   //@ ready
  for (let k = 0; k < ready.length; k++) {
    const v = ready[k];
    for (const [w, i] of links[v]) {
      if (talks[i] > 0) continue;                 //@ look
      talks[i] = known[v] * (n - known[v]);       //@ times
      known[w] += known[v];                       //@ hear
      silent[w]--;
      if (silent[w] === 1) ready.push(w);         //@ next
    }
  }
  return talks;                                   //@ end
}
` } }],
}
