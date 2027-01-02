// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const different = (paths) => { const seen = new Set(); return paths.filter(([a, b]) => { const key = a < b ? `${a} ${b}` : `${b} ${a}`; return a !== b && !seen.has(key) && seen.add(key) }) }
const most = (places, paths) => { const many = Array(places).fill(0); for (const [a, b] of paths) { many[a]++; many[b]++ } return many.reduce((x, y) => Math.max(x, y), 0) }
function strip(n, reach) {
  const label = [], mid = n >> 1
  for (let d = 0, i = 0; i < n; d++) { if (mid + d < n) label[mid + d] = i++; if (d && mid - d >= 0) label[mid - d] = i++ }
  return { places: n, paths: upTo(n).flatMap((p) => upTo(reach).filter((j) => p + j + 1 < n).map((j) => [label[p], label[p + j + 1]])) }
}
export default {
  level: 'very hard',
  sections: ['advanced-graphs', 'graph-search'],
  call: {
    name: 'guardedIslands',
    takes: {
      places: { type: 'int', label: 'Number of crossings', min: 1, max: 20000, most: 10 },
      paths: { type: 'int[][]', label: 'Paths', min: 0, max: 19999, least: 0, upTo: 60000, most: 14 },
    },
    gives: 'int[]',
    valid: ({ places, paths }) => (paths.some((p) => p.length !== 2 || p[0] >= places || p[1] >= places || p[0] === p[1]) ? 'Each path joins two different crossings that exist.' : different(paths).length < paths.length ? 'Two crossings are joined by one path at most.' : most(places, paths) > 30 ? 'At most 30 paths meet at a crossing.' : undefined),
  },
  examples: [
    { in: { places: 9, paths: [[1, 2], [2, 4], [4, 6], [6, 1], [1, 4], [6, 8], [0, 3], [3, 5], [5, 7], [7, 0]] }, out: [1], why: 'On the island with 1, 2, 4, 6 and 8 the guard begins at 4, and only 8 is out of his reach. He goes to 6, and the thief is trapped. In the ring 0, 3, 5, 7 the thief always goes to the crossing opposite the guard.' },
    { in: { places: 7, paths: [[0, 4], [4, 6], [6, 0], [2, 5]] }, out: [0, 1, 2, 3], why: 'A ring of three, a single path, and the crossings 1 and 3, each an island of its own. There the thief has to choose the crossing where the guard already stands.' },
    { in: { places: 6, paths: [[0, 1], [1, 3], [3, 4], [4, 5], [5, 0], [2, 0], [2, 1], [2, 3], [2, 4], [2, 5]] }, out: [0], why: 'The outer ring alone would save the thief. But from 2 in the middle the guard reaches every crossing with his first move.' },
  ],
  hidden: [
    { name: 'A single crossing', in: { places: 1, paths: [] }, breaks: 'Waiting for a path before an island counts. Both have to choose the only crossing, so the thief is caught.', catches: ['Forgets islands without a path'] },
    { name: 'A ring of three', in: { places: 3, paths: [[2, 0], [0, 1], [1, 2]] }, breaks: 'Calling every ring safe for the thief. In a ring of three the guard sees both other crossings.', catches: ['Looks for islands without a ring'] },
    { name: 'A ring of four', in: { places: 4, paths: [[0, 2], [2, 1], [1, 3], [3, 0]] }, breaks: 'Folding 0 onto 1 because both see 2 and 3. They do not see each other, so the thief at 0 may stay there.', catches: ['Folds onto a crossing that is no neighbour'] },
    { name: 'A long chain', in: { places: 7, paths: [[3, 0], [0, 5], [5, 1], [1, 6], [6, 2], [2, 4]] }, breaks: 'Looking for a crossing that sees all others. Here none does, but the thief is driven to an end.', catches: ['Looks for one crossing that sees all', 'Goes over the map only once'] },
    { name: 'A ring around the middle', in: { places: 8, paths: [[1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 1], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7]] }, breaks: 'Taking away only crossings whose neighbours all see each other. Here nobody has that, and still the guard wins from the middle.', catches: ['Folds only where all neighbours see each other'] },
    { name: 'Triangles everywhere', in: { places: 6, paths: [[0, 1], [0, 2], [0, 4], [0, 5], [3, 1], [3, 2], [3, 4], [3, 5], [1, 2], [2, 4], [4, 5], [5, 1]] }, breaks: 'Believing that triangles are enough. Each crossing sees all but one here, and the thief always goes to that one.', catches: ['Folds onto a crossing that is no neighbour'] },
    { name: 'A ring with two tails', in: { places: 9, paths: [[2, 5], [5, 8], [8, 3], [3, 2], [5, 0], [0, 6], [3, 1], [4, 7]] }, breaks: 'Calling an island good because something could be folded. The tails go, but the ring of 2, 5, 8 and 3 stays.', catches: ['Folds onto a crossing that is no neighbour'] },
    { name: 'The last one is not the smallest', in: { places: 5, paths: [[0, 3], [3, 1], [1, 4], [4, 2], [0, 1]] }, breaks: 'Returning the crossing that is left at the end. The island has to be named by its smallest number, and 0 is folded early.', catches: ['Returns the crossing that is left'] },
    {
      name: 'Densest groups', size: 4000,
      make: (r, n) => { const paths = []; let from = 0; for (let g = 0; from + 32 <= n && from < 4000; g++) { const k = g % 2 ? 31 : 32; for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) if (k === 31 || j !== i + 16) paths.push([from + i, from + j]); from += k } return { places: n, paths } },
      breaks: 'Comparing in too many steps where 30 paths meet at each crossing. In every second group each crossing misses just one other, and no thief is caught there.', catches: ['begin-again-after-each-fold: js, python, java', 'Folds onto a crossing that is no neighbour', 'Looks for islands without a ring'], near: ['begin-again-after-each-fold: cpp'],
    },
    { name: 'Many islands, by chance', size: 20000, make: 'random', breaks: 'Beginning the search again at crossing 0 after every fold. The islands that cannot be folded are looked at thousands of times.', catches: ['begin-again-after-each-fold', 'Goes over the map only once'] },
    {
      name: 'A net that nobody can fold', size: 20000,
      make: (r, n) => { const wide = Math.max(1, Math.floor(Math.sqrt(n / 2))), high = Math.floor(n / wide), at = (x, y) => ((y + high) % high) * wide + ((x + wide) % wide); return { places: n, paths: different(upTo(high).flatMap((y) => upTo(wide).flatMap((x) => [[at(x, y), at(x + 1, y)], [at(x, y), at(x, y + 1)], [at(x, y), at(x + 1, y + 1)]]))) } },
      want: () => [], breaks: 'Writing down every position of guard and thief. On one island with 20,000 crossings these are 400 million, and twice that with whose turn it is.', catches: ['every-position-from-the-end'],
    },
    { name: 'One long island', size: 20000, make: 'worst', want: () => [0], breaks: 'Searching from the front after every fold. Only the two ends can be folded, and they have the largest numbers.', catches: ['every-position-from-the-end', 'begin-again-after-each-fold: js, python, java', 'Looks for islands without a ring', 'Looks for one crossing that sees all', 'Goes over the map only once'], near: ['begin-again-after-each-fold: cpp'] },
  ],
  random: (r, n) => {
    const places = n ?? r.int(1, 10), name = r.shuffle(upTo(places)), paths = [], many = Array(places).fill(0)
    const join = (a, b) => { if (many[a] < 30 && many[b] < 30) { paths.push([a, b]); many[a]++; many[b]++ } }
    for (let from = 0; from < places;) {
      const k = Math.min(places - from, r.int(1, n ? 20 : 8)), near = [new Set([0])], wild = r.chance(0.4)
      for (let i = 1; i < k; i++) {
        const u = r.int(Math.max(0, i - 6), i - 1), see = new Set([i, u])
        for (const w of near[u]) if (see.size < 6 && r.chance(0.5)) see.add(w)
        if (wild && r.chance(0.4)) see.add(r.int(Math.max(0, i - 4), i - 1))
        near.push(see)
        for (const w of see) if (w !== i) { near[w].add(i); join(from + w, from + i) }
      }
      from += k
    }
    return { places, paths: r.shuffle(different(paths)).slice(0, n ? 60000 : 14).map(([a, b]) => [name[a], name[b]]) }
  },
  worst: (n) => strip(n, 3),
  approaches: [{ code: { js: `
function guardedIslands(places, paths) {
  const near = Array.from({ length: places }, (_, v) => new Set([v]));   // itself too
  for (const [a, b] of paths) {
    near[a].add(b);
    near[b].add(a);
  }
  const island = new Array(places).fill(-1);
  for (let first = 0; first < places; first++) {
    if (island[first] >= 0) continue;
    island[first] = first;
    const todo = [first];
    for (const v of todo) {
      for (const w of near[v]) if (island[w] < 0) { island[w] = first; todo.push(w); }
    }
  }
  const sees = (u, v) => {   // does u see everything that v sees?
    for (const w of near[v]) if (!near[u].has(w)) return false;
    return true;
  };
  const canFold = (v) => {
    for (const u of near[v]) if (u !== v && sees(u, v)) return true;
    return false;
  };
  const gone = new Array(places).fill(false);
  const queue = [...gone.keys()];                    //@ all
  for (const v of queue) {   // the queue grows while it is read
    if (gone[v] || !canFold(v)) continue;            //@ look
    gone[v] = true;                                  //@ fold
    for (const w of near[v]) {
      if (w === v) continue;
      near[w].delete(v);
      queue.push(w);                                 //@ wake
    }
  }
  const out = [];
  for (let v = 0; v < places; v++) if (!gone[v] && near[v].size === 1) out.push(island[v]);
  return out.sort((a, b) => a - b);                  //@ end
}
` } }],
}
