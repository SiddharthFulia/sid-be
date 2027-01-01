// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const nearOf = (n, links) => {
  const near = Array.from({ length: n }, () => [])
  for (const [a, b] of links) { near[a].push(b); near[b].push(a) }
  return near
}
function walkFrom(near, start) {
  const line = [start], before = Array(near.length).fill(-1), depth = Array(near.length).fill(0)
  before[start] = start
  for (const knot of line) for (const other of near[knot]) if (before[other] < 0) { before[other] = knot; depth[other] = depth[knot] + 1; line.push(other) }
  return { line, before, depth }
}
export default {
  level: 'medium',
  sections: ['tree-techniques'],
  call: {
    name: 'lowestRoots',
    takes: {
      n: { type: 'int', label: 'Knots', min: 1, max: 50000, most: 9 },
      links: { type: 'int[][]', label: 'Strings', min: 0, max: 49999, least: 0, upTo: 49999, most: 8 },
    },
    gives: 'int[]',
    valid({ n, links }) {
      if (links.some((l) => l.length !== 2)) return 'Each string needs two knots, such as [0, 3].'
      const far = links.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no knot ${far}. With ${n} knots the last one is ${n - 1}.`
      if (links.length !== n - 1) return `${n} knots need ${n - 1} strings to be a tree, not ${links.length}.`
      if (walkFrom(nearOf(n, links), 0).line.length < n) return 'Not all knots hang together, so this is no tree.'
    },
  },
  examples: [
    { in: { n: 8, links: [[0, 3], [3, 4], [7, 3], [1, 3], [6, 1], [2, 6], [5, 2]] }, out: [1, 6], why: 'Held at 1 or at 6, the deepest knot is 3 strings down. Held at 3, the knot with the most strings, it is 4: down to 5.' },
    { in: { n: 5, links: [[2, 0], [4, 2], [2, 3], [1, 4]] }, out: [2, 4], why: 'From 2 the deepest knot is 1, from 4 it is 0 and 3. Both are 2 strings away. From everywhere else it is 3.' },
    { in: { n: 3, links: [[0, 2], [1, 2]] }, out: [2], why: 'Held in the middle, both others hang 1 string deep.' },
  ],
  cases: [
    { name: 'A single knot', in: { n: 1, links: [] } },
    { name: 'Two knots', in: { n: 2, links: [[1, 0]] } },
    { name: 'A star', in: { n: 6, links: [[4, 0], [4, 1], [4, 2], [4, 3], [4, 5]] } },
    { name: 'A chain of seven', in: { n: 7, links: [[3, 0], [0, 5], [5, 2], [2, 6], [6, 1], [1, 4]] } },
    { name: 'A chain of six', in: { n: 6, links: [[5, 4], [4, 3], [3, 2], [2, 1], [1, 0]] } },
    { name: 'Many tips at one end', in: { n: 9, links: [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [5, 6], [6, 7], [7, 8]] } },
    { name: 'The first knot lies aside', in: { n: 8, links: [[0, 3], [3, 1], [1, 2], [2, 4], [3, 5], [5, 6], [6, 7]] } },
  ],
  large: [500, 50000],
  random(r, n = r.int(1, 9)) {
    const mix = r.shuffle(r.list(n, (i) => i)), reach = n > 9 ? 40 : r.int(1, 8)
    const links = r.list(Math.max(0, n - 1), (i) => [mix[i + 1], mix[r.int(Math.max(0, i + 1 - reach), i)]])
    return { n, links: r.shuffle(links.map(([a, b]) => (r.chance(0.5) ? [a, b] : [b, a]))) }
  },
  worst(n) {
    const at = (i) => (i % 2 ? n - 1 - (i >> 1) : i >> 1)
    return { n, links: Array.from({ length: n - 1 }, (_, i) => [at(i), at(i + 1)]) }
  },
  same: 'any order',
  approaches: [{ code: { js: `
function lowestRoots(n, links) {
  const near = Array.from({ length: n }, () => []);   //@ count
  for (const [a, b] of links) {                //@ count
    near[a].push(b);
    near[b].push(a);
  }
  const open = near.map((row) => row.length);  //@ count

  let left = n;
  let layer = [];
  for (let knot = 0; knot < n; knot++) if (open[knot] <= 1) layer.push(knot);   //@ find
  while (left > 2) {                           //@ tips gone
    left -= layer.length;                      //@ tips
    const below = [];
    for (const leaf of layer) {                //@ cut
      for (const knot of near[leaf]) {         //@ cut
        open[knot]--;                          //@ cut
        if (open[knot] === 1) below.push(knot);   //@ next
      }
    }
    layer = below;                             //@ gone
  }
  return layer;                                //@ end
}
` } }],
}
