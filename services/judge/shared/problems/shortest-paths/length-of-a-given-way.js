// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FIRST = [[0, 2, 7], [3, 0, 6], [0, 3, 4], [4, 0, 3], [2, 1, 2], [1, 4, 2]]
const joins = ([a, b], x, y) => (a === x && b === y) || (a === y && b === x)
const walk = (r, n, paths, k, from) => {
  const near = range(0, n).map(() => [])
  for (const [a, b] of paths) { near[a].push(b); near[b].push(a) }
  const diary = [from ?? paths[0][0]]
  while (diary.length < k && near[diary.at(-1)].length) diary.push(r.pick(near[diary.at(-1)]))
  return diary
}
const many = (r, m) => { const n = Math.min(20000, Math.max(3, m >> 3)); return { n, paths: r.list(m, () => { const a = r.int(0, n - 1); return [a, (a + r.int(1, n - 1)) % n, r.int(1, 100000)] }) } }
const stretch = (m) => Math.min(20000, Math.max(2, m >> 2))
export default {
  level: 'easy',
  sections: ['graph-search'],
  call: {
    name: 'lengthOfWay',
    takes: {
      n: { type: 'int', label: 'Wells', min: 1, max: 20000, most: 7 },
      paths: { type: 'int[][]', label: 'Paths (two wells, length)', min: 0, max: 100000, least: 0, upTo: 200000, most: 9 },
      diary: { type: 'int[]', label: 'Diary', min: 0, max: 19999, least: 1, upTo: 20000, most: 7 },
    },
    gives: 'int',
    valid({ n, paths, diary }) {
      for (const path of paths) {
        if (path.length !== 3) return 'Each path needs two wells and a length, such as [0, 2, 15].'
        if (path[0] >= n || path[1] >= n) return `There is no well ${Math.max(path[0], path[1])}. With ${n} wells the last one is ${n - 1}.`
        if (path[0] === path[1]) return `A path leads from well ${path[0]} to itself.`
        if (path[2] < 1) return 'Each path is at least 1 long.'
      }
      for (let i = 0; i < diary.length; i++) {
        if (diary[i] >= n) return `The diary names well ${diary[i]}. With ${n} wells the last one is ${n - 1}.`
        if (i && diary[i] === diary[i - 1]) return `The diary names well ${diary[i]} twice in a row. A way leads from one well to another.`
      }
    },
  },
  examples: [
    { in: { n: 5, paths: FIRST, diary: [2, 0, 3, 0, 4] }, out: 18, why: 'The four parts are 7, 4, 4 and 3 long. Two paths join the wells 0 and 3, and the one with the length 4 is the shorter one.' },
    { in: { n: 4, paths: [[1, 0, 5], [1, 2, 8], [3, 2, 1]], diary: [0, 1, 3] }, out: -1, why: 'From 0 to 1 there is a path, but none joins the wells 1 and 3. The caravan would have had to write down well 2 as well.' },
    { in: { n: 3, paths: [[0, 1, 9]], diary: [2] }, out: 0, why: 'The caravan stayed at one well, so its way has the length 0. It does not matter that no path leads there.' },
  ],
  hidden: [
    { name: 'One well and no path', in: { n: 1, paths: [], diary: [0] }, breaks: 'Returning -1 for an empty map. The caravan never leaves the well, so its way is 0 long and nothing is missing.', catches: ['Takes a length of 0 for a missing path'] },
    { name: 'One entry, two paths', in: { n: 3, paths: [[0, 1, 4], [2, 1, 4]], diary: [1] }, breaks: 'Taking a total of 0 for a sign that something is missing. With one entry there is no part to add up.', catches: ['Takes a length of 0 for a missing path'] },
    { name: 'To and fro', in: { n: 2, paths: [[0, 1, 100000]], diary: [0, 1, 0, 1] }, breaks: 'Keeping a path in the direction in which the list names it. The caravan also comes back from 1 to 0.', catches: ['Uses each path in one direction only', 'Returns the shortest way between the two ends'] },
    { name: 'Three paths, the short one in the middle', in: { n: 2, paths: [[0, 1, 8], [0, 1, 2], [1, 0, 5]], diary: [1, 0] }, breaks: 'Keeping the first or the last of several paths. Here both are longer than the second one.', catches: ['Keeps the last of several paths', 'Keeps the first of several paths'] },
    { name: 'Only the last part is missing', in: { n: 5, paths: [[0, 1, 3], [1, 2, 4], [3, 4, 6]], diary: [0, 1, 2, 3] }, breaks: 'Leaving out a part that is not on the map and returning 7. One gap is enough for -1.', catches: ['Leaves out the parts that are not on the map'] },
    { name: 'Only the first part is missing', in: { n: 4, paths: [[2, 3, 1], [1, 2, 1]], diary: [0, 1, 2, 3] }, breaks: 'Returning 2 for the two parts that are there. No path leads from well 0 to well 1.', catches: ['Leaves out the parts that are not on the map'] },
    { name: 'A detour on purpose', in: { n: 3, paths: [[0, 1, 5], [1, 2, 5], [0, 2, 1]], diary: [0, 1, 2] }, breaks: 'Searching for a shorter way. Straight from 0 to 2 it is 1, but the caravan went by well 1.', catches: ['Returns the shortest way between the two ends'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Going through 200,000 paths for each of 19,999 parts: 4 billion steps.', catches: ['all-paths-each-time', 'Uses each path in one direction only'] },
    { name: 'Largest size, gap at the very end', size: 200000, make: (r, m) => { const map = many(r, m), diary = walk(r, map.n, map.paths, stretch(m)), last = diary.at(-1), next = new Set(map.paths.flatMap(([a, b]) => (a === last ? [b] : b === last ? [a] : []))); return { ...map, diary: [...diary.slice(1), range(0, map.n).find((x) => x !== last && !next.has(x)) ?? (last ? 0 : 1)] } }, breaks: 'Leaving out what is not on the map. 19,998 parts are fine, and only the last step has no path.', catches: ['all-paths-each-time', 'Leaves out the parts that are not on the map'] },
    { name: 'Largest size, one long path to and fro', size: 200000, make: 'worst', want: ({ diary }) => 100000 * (diary.length - 1), breaks: 'Going through all paths for each part, although the caravan walks the same path every time.', catches: ['all-paths-each-time'] },
    { name: 'Largest size, one well in the middle', size: 200000, make: (r, m) => { const n = Math.min(20000, Math.max(3, m >> 1)), paths = range(0, m).map((i) => [0, 1 + (i % (n - 1)), r.int(1, 100000)]); return { n, paths: r.shuffle(paths).map(([a, b, length]) => (r.chance(0.5) ? [a, b, length] : [b, a, length])), diary: range(0, stretch(m)).map((i) => (i % 2 ? 0 : 1 + ((i * 7) % (n - 1)))) } }, breaks: 'Looking through the paths of the well where the caravan stands. All 200,000 paths end at well 0.', catches: ['all-paths-each-time', 'Keeps the last of several paths'] },
  ],
  random(r, n) {
    if (n) { const map = many(r, n); return { ...map, diary: walk(r, map.n, map.paths, stretch(n)) } }
    const few = r.int(3, 6), paths = r.list(r.int(0, 8), () => { const a = r.int(0, few - 1); return [a, (a + r.int(1, few - 1)) % few, r.int(1, 20)] }).filter(([a, b], i, all) => all.slice(0, i).filter((x) => joins(x, a, b)).length < 2)
    if (!paths.length || r.chance(0.25)) { const diary = [r.int(0, few - 1)]; while (r.chance(0.5)) diary.push((diary.at(-1) + r.int(1, few - 1)) % few); return { n: few, paths, diary } }
    return { n: few, paths, diary: walk(r, few, paths, r.int(1, 7)) }
  },
  worst: (m) => { const n = Math.min(20000, m); return { n, paths: range(0, m).map((i) => (i < m - 1 ? [i % (n - 1), (i % (n - 1)) + 1, 100000] : [n - 2, n - 1, 100000])), diary: range(0, Math.min(20000, m)).map((i) => (i % 2 ? n - 1 : n - 2)) } },
  approaches: [{ code: { js: `
function lengthOfWay(n, paths, diary) {
  const pairOf = (a, b) => Math.min(a, b) * n + Math.max(a, b);
  const shortest = new Map();                        //@ begin
  for (const [x, y, length] of paths) {
    const pair = pairOf(x, y), old = shortest.get(pair);    //@ enter
    if (old === undefined || length < old) shortest.set(pair, length);    //@ enter
  }

  let total = 0;                                     //@ total
  for (let i = 1; i < diary.length; i++) {
    const length = shortest.get(pairOf(diary[i - 1], diary[i]));    //@ look
    if (length === undefined) return -1;             //@ gap
    total += length;                                 //@ add
  }
  return total;                                      //@ end
}
` } }],
}
