// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const linksOf = (paths) => { const links = range(0, paths.length + 1).map(() => []); for (const [a, b] of paths) { links[a]?.push(b); links[b]?.push(a) } return links }
function search(links, start, cut = []) {
  const up = links.map(() => -1), far = links.map(() => -1), order = [start]
  far[start] = 0
  for (const v of order) for (const w of links[v]) if (far[w] < 0 && !cut[w]) { far[w] = far[v] + 1; up[w] = v; order.push(w) }
  return { up, far, order }
}
export default {
  level: 'very hard',
  call: {
    name: 'countCourses',
    takes: {
      paths: { type: 'int[][]', label: 'Paths between benches', min: 0, max: 19999, least: 0, upTo: 19999, most: 8 },
      k: { type: 'int', label: 'Length of a course (k)', min: 1, max: 20000 },
    },
    gives: 'int',
    valid({ paths }) {
      const n = paths.length + 1
      if (paths.some((p) => p.length !== 2)) return 'Each path joins two benches.'
      if (paths.some((p) => p.some((v) => v >= n))) return `With ${n - 1} paths there are only the benches 0 to ${n - 1}.`
      if (search(linksOf(paths), 0).order.length < n) return 'Some bench cannot be reached, or the paths make a round. There has to be exactly one way between any two benches.'
      return undefined
    },
  },
  examples: [
    { in: { paths: [[0, 1], [2, 0], [3, 0], [1, 4], [5, 2], [4, 6], [7, 4]], k: 3 }, out: 6, why: 'The courses with three paths are 0–6, 0–7, 1–5, 2–4, 3–4 and 3–5. From 0 to 6 it goes over 1 and 4.' },
    { in: { paths: [[2, 0], [1, 2], [2, 3], [4, 2]], k: 2 }, out: 6, why: 'All four paths meet at bench 2. Any two of the other benches 0, 1, 3 and 4 are two paths apart, and that makes six pairs.' },
    { in: { paths: [[1, 0], [1, 2]], k: 3 }, out: 0, why: 'The longest way here has two paths.' },
  ],
  cases: [
    { name: 'One bench, no path', in: { paths: [], k: 20000 } },
    { name: 'Length 1 counts the paths', in: { paths: [[0, 3], [3, 1], [3, 5], [5, 2], [5, 4]], k: 1 } },
    { name: 'Seven benches in a row', in: { paths: [[0, 4], [4, 2], [2, 6], [6, 1], [1, 5], [5, 3]], k: 4 } },
    { name: 'The whole row, one course', in: { paths: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]], k: 5 } },
    { name: 'Longer than the longest way', in: { paths: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]], k: 6 } },
    { name: 'Two bushes and a way between', in: { paths: [[0, 1], [0, 2], [0, 3], [0, 4], [4, 5], [5, 6], [5, 7], [5, 8]], k: 3 } },
    { name: 'Three arms of the same length', in: { paths: [[6, 0], [0, 1], [1, 2], [6, 3], [3, 4], [6, 5], [5, 7]], k: 4 } },
    { name: 'Bench 0 far outside', in: { paths: [[0, 1], [1, 2], [2, 3], [3, 4], [3, 5], [3, 6], [6, 7]], k: 2 } },
  ],
  large: [1000, 19999],
  random(r, n) {
    const count = n === undefined ? r.int(1, 8) : n, near = r.chance(0.5), names = r.shuffle(range(0, count + 1))
    return {
      paths: r.shuffle(r.list(count, (i) => { const pair = [names[r.int(near ? Math.max(0, i - 2) : 0, i)], names[i + 1]]; return r.chance(0.5) ? pair : pair.reverse() })),
      k: n === undefined ? r.int(1, 4) : r.int(2, near ? Math.max(2, count >> 3) : 12),
    }
  },
  worst: (n) => ({ paths: range(0, n).map((i) => [i, i + 1]), k: Math.max(1, n >> 1) }),
  approaches: [{ code: { js: `
function countCourses(paths, k) {
  const n = paths.length + 1, links = Array.from({ length: n }, () => []);
  for (const [a, b] of paths) {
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

  const strip = Array.from({ length: n }, () => []);   //@ begin
  let total = 0;
  for (let i = n - 1; i >= 0; i--) {
    const v = order[i], own = strip[v];
    if (own.length >= k) total += own[own.length - k];   //@ own
    if (i === 0) break;
    own.push(1);                              //@ push
    const other = strip[up[v]], longer = own.length > other.length;
    const seen = longer ? own : other, add = longer ? other : own;
    const a = add.length, s = seen.length;
    for (let d = 1; d <= a; d++) {
      if (k - d >= 1 && k - d <= s) total += add[a - d] * seen[s - k + d];   //@ match test
    }
    for (let d = 1; d <= a; d++) seen[s - d] += add[a - d];   //@ add
    strip[up[v]] = seen;                      //@ give
    strip[v] = null;
  }
  return total;                               //@ end
}
` } }],
}
