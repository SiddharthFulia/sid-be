// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const nodesOf = (n) => Array.from({ length: n }, (_, i) => i)
const key = (a, b) => `${Math.min(a, b)} ${Math.max(a, b)}`
export default {
  level: 'medium',
  call: {
    name: 'hasRoundWalk',
    takes: {
      n: { type: 'int', label: 'Places', min: 1, max: 50000, most: 8 },
      paths: { type: 'int[][]', label: 'Paths', min: 0, max: 49999, least: 0, upTo: 50000, most: 10 },
    },
    gives: 'bool',
    valid({ n, paths }) {
      if (paths.some((p) => p.length !== 2)) return 'Each path needs two places, such as [0, 3].'
      const far = paths.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no place ${far}. With ${n} places the last one is ${n - 1}.`
      const same = paths.find(([a, b]) => a === b)
      if (same) return `[${same.join(', ')}]: a path joins two different places.`
      const seen = new Set()
      for (const [a, b] of paths) { if (seen.has(key(a, b))) return `There are two paths between ${a} and ${b}. One at most is allowed.`; seen.add(key(a, b)) }
    },
  },
  examples: [
    { in: { n: 7, paths: [[0, 1], [1, 2], [4, 5], [6, 3], [1, 3], [3, 4], [5, 6]] }, out: true, why: 'From 3 to 4, 5, 6 and back to 3. Each of the four paths is used once.' },
    { in: { n: 5, paths: [[0, 1], [0, 2], [2, 3], [2, 4]] }, out: false, why: 'Every walk ends in 1, 3 or 4 at some point, and from there only the same path leads back.' },
    { in: { n: 6, paths: [[0, 1], [2, 3], [3, 4], [4, 2]] }, out: true, why: 'The round walk goes through 2, 3 and 4. It does not matter that you cannot get there from 0.' },
  ],
  cases: [
    { name: 'One place', in: { n: 1, paths: [] } },
    { name: 'One path', in: { n: 2, paths: [[0, 1]] } },
    { name: 'Three in a ring', in: { n: 3, paths: [[0, 1], [1, 2], [2, 0]] } },
    { name: 'A long line', in: { n: 6, paths: [[3, 2], [0, 1], [4, 5], [1, 2], [3, 4]] } },
    { name: 'A star', in: { n: 6, paths: [[2, 0], [2, 1], [2, 3], [2, 4], [2, 5]] } },
    { name: 'A ring far from place 0', in: { n: 8, paths: [[0, 1], [1, 2], [3, 4], [4, 5], [5, 6], [6, 7], [7, 3]] } },
    { name: 'All places in one ring', in: { n: 6, paths: [[0, 1], [2, 3], [4, 5], [1, 2], [3, 4], [5, 0]] } },
    { name: 'Two parts without a ring', in: { n: 7, paths: [[0, 1], [1, 2], [3, 4], [4, 5], [4, 6]] } },
    { name: 'A ring here, and a path elsewhere', in: { n: 6, paths: [[0, 1], [1, 2], [2, 0], [3, 4]] } },
    { name: 'Many paths, but not at place 0', in: { n: 7, paths: [[0, 1], [3, 4], [3, 5], [3, 6], [4, 5], [4, 6], [5, 6]] } },
  ],
  large: [2000, 50000],
  random(r, size) {
    const n = size ?? r.int(2, 8), mix = r.shuffle(nodesOf(n)), paths = new Map(), add = (a, b) => { if (a !== b && !paths.has(key(a, b))) paths.set(key(a, b), r.chance(0.5) ? [a, b] : [b, a]) }
    for (let i = 1; i < n; i++) if (size ? i !== n >> 1 : r.chance(0.75)) add(mix[r.int(0, i - 1)], mix[i])
    if (r.chance(0.6)) add(r.int(0, n - 1), r.int(0, n - 1))
    while (size && paths.size < n) add(r.int(0, n - 1), r.int(0, n - 1))
    return { n, paths: r.shuffle([...paths.values()]) }
  },
  worst: (n) => ({ n, paths: nodesOf(n - 1).map((i) => [i, i + 1]) }),
  approaches: [{ code: { js: `
function hasRoundWalk(n, paths) {
  const parent = Array.from({ length: n }, (_, place) => place);   //@ begin
  const size = Array(n).fill(1);               //@ begin

  function top(place) {
    while (parent[place] !== place) {
      parent[place] = parent[parent[place]];
      place = parent[place];
    }
    return place;
  }

  for (const [from, to] of paths) {
    let a = top(from), b = top(to);            //@ round
    if (a === b) return true;                  //@ round
    if (size[a] < size[b]) [a, b] = [b, a];    //@ join swap
    parent[b] = a;                             //@ join
    size[a] += size[b];                        //@ join
  }

  return false;                                //@ end
}
` } }],
}
