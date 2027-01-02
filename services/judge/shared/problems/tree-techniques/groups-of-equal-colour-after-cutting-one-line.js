// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function site(paths) {
  const n = paths.length + 1, links = range(0, n).map(() => []), above = Array(n).fill(-1), order = [0], met = Array(n).fill(false), kids = range(0, n).map(() => [])
  for (const [a, b] of paths) { links[a]?.push(b); links[b]?.push(a) }
  met[0] = true
  for (const v of order) for (const w of links[v]) if (!met[w]) { met[w] = true; above[w] = v; kids[v].push(w); order.push(w) }
  const side = (a, b) => { const part = [a], from = [b]; for (let i = 0; i < part.length; i++) for (const w of links[part[i]]) if (w !== from[i]) { part.push(w); from.push(part[i]) } return part }
  return { n, above, order, side, tree: (tone = {}, notes) => ({ cells: range(0, n), kids, root: 0, tone, ...(notes ? { notes } : {}) }) }
}
function pitched(r, before, pet) {
  const n = before.length, names = r.shuffle(range(0, n)), pets = Array(n)
  for (let i = 0; i < n; i++) pets[names[i]] = pet(i)
  return { paths: r.shuffle(range(1, n).map((i) => (r.chance(0.5) ? [names[i], names[before[i]]] : [names[before[i]], names[i]]))), pets }
}
const betweenAll = ({ pets }) => pets.filter((p) => p === 0).length + 1
export default {
  level: 'medium',
  sections: ['hashing'],
  call: {
    name: 'goodPaths',
    takes: {
      paths: { type: 'int[][]', label: 'Paths between tents', min: 0, max: 199999, least: 1, upTo: 199999, most: 8 },
      pets: { type: 'int[]', label: 'Who lives in the tent', min: 0, max: 2, least: 2, upTo: 200000, most: 9 },
    },
    gives: 'int',
    valid({ paths, pets }) {
      const n = paths.length + 1
      if (paths.some((p) => p.length !== 2)) return 'Each path joins two tents.'
      if (paths.some((p) => p.some((v) => v >= n))) return `With ${n - 1} ${n === 2 ? 'path' : 'paths'} the last tent is number ${n - 1}.`
      if (pets.length !== n) return `There are ${n} tents, so ${n} entries for the animals are needed.`
      return site(paths).order.length < n ? 'The paths form a ring somewhere, or a tent cannot be reached.' : undefined
    },
  },
  examples: [
    { in: { paths: [[4, 0], [0, 5], [1, 0], [2, 1], [2, 6], [3, 2], [1, 7]], pets: [0, 0, 0, 2, 1, 1, 2, 0] }, out: 2, why: 'The dogs live in 4 and 5, the cats in 3 and 6. Between 0 and 1 or between 1 and 2 all dogs are on one side and all cats on the other. If you close the path to 4, one dog is alone, but the other one is still with the cats.' },
    { in: { paths: [[0, 1], [2, 1], [3, 2]], pets: [1, 2, 1, 2] }, out: 0, why: 'Dog, cat, dog and cat live in a row. Whichever path you close, at least one part still has both animals.' },
    { in: { paths: [[1, 0], [0, 2], [3, 0]], pets: [1, 0, 0, 1] }, out: 3, why: 'There is no cat at all. So no part can have both animals, and every path is a good choice.' },
  ],
  hidden: [
    { name: 'Two tents', in: { paths: [[1, 0]], pets: [2, 1] }, breaks: 'Looking for a path with an animal on neither end. Here the only path is the good one.' },
    { name: 'Only dogs', in: { paths: [[0, 1], [1, 2], [2, 3]], pets: [1, 1, 0, 1] }, breaks: 'Asking for all dogs on one side and all cats on the other. Without cats the dogs may be on both sides.', catches: ['Wants all dogs on one side'] },
    { name: 'No animal at all', in: { paths: [[0, 1], [0, 2]], pets: [0, 0, 0] }, breaks: 'Returning 0 because there is nothing to keep apart. Nobody is with the wrong animal, so both paths are good.' },
    { name: 'The rest is mixed', in: { paths: [[0, 1], [1, 2], [2, 3]], pets: [1, 2, 0, 2] }, breaks: 'Looking at one part only. Tent 3 by itself is fine, but in the other part a dog and a cat are left.', catches: ['Looks only at the part below'] },
    { name: 'Empty tents on the way', in: { paths: [[0, 1], [1, 2], [2, 3]], pets: [2, 0, 0, 1] }, breaks: 'Taking empty tents for a third kind of animal. They may be in any part, so all three paths are good.', catches: ['Counts empty tents as a third kind'] },
    { name: 'The far end first', in: { paths: [[2, 0], [1, 2], [3, 1]], pets: [1, 2, 0, 2] }, breaks: 'Believing that the first tent of each pair is the one nearer to tent 0.', catches: ['Takes the first of each pair for the upper one'] },
    { name: 'Three hundred in two groups', size: 300, make: (r, n) => pitched(r, range(0, n).map((i) => (i ? (i < n >> 1 ? r.int(0, i - 1) : r.int(Math.max((n >> 1) - 1, i - 9), i - 1)) : -1)), (i) => (i < n >> 1 ? r.int(0, 1) : i < (n >> 1) + 20 ? 0 : 2 * r.int(0, 1))), breaks: 'A path that is good in the middle, or one that is not at the edge. The groups have empty tents between them.', catches: ['Looks only at the part below', 'Counts empty tents as a third kind'] },
    { name: 'Largest size, all in one row', size: 200000, make: (r, n) => pitched(r, range(-1, n - 1), (i) => (i < Math.floor(n / 3) ? 1 : i < Math.floor((2 * n) / 3) ? 0 : 2)), want: betweenAll, breaks: 'Walking through a part again for each path. Or a function that calls itself from tent to tent, 200,000 calls deep.', catches: ['close-and-walk', 'Looks only at the part below'] },
    { name: 'Largest size, a row with a bush', size: 200000, make: (r, n) => pitched(r, range(-1, n - 1).map((p) => Math.min(p, n >> 1)), (i) => (i < n >> 2 ? 1 : i <= n >> 1 ? 0 : 2)), want: ({ pets }) => pets.filter((p) => p === 0).length, breaks: 'Walking through the long row again for each of the 100,000 tents at its end.', catches: ['close-and-walk', 'Looks only at the part below'] },
    { name: 'Largest size, all around one', size: 200000, make: (r, n) => pitched(r, range(-1, n - 1).map((p) => Math.min(p, 0)), (i) => (i === 1 ? 1 : i === 2 ? 2 : 0)), want: () => 2, breaks: 'Searching for the two animals again and again. Only the paths of the one dog and the one cat are good.', catches: ['close-and-walk'] },
    { name: 'Largest size, only cats', size: 200000, make: (r, n) => pitched(r, range(0, n).map((i) => (i ? r.int(Math.max(0, i - 400), i - 1) : -1)), () => 2 * r.int(0, 1)), want: ({ paths }) => paths.length, breaks: 'Asking for all cats in one part. There is no dog, so every path is a good choice.', catches: ['close-and-walk', 'Wants all dogs on one side'] },
  ],
  random(r, n = r.int(2, 9)) {
    const near = r.chance(0.5), before = range(0, n).map((i) => (i ? r.int(near ? Math.max(0, i - 2) : 0, i - 1) : -1)), half = r.int(0, n)
    return pitched(r, before, r.chance(0.7) ? (i) => r.pick([0, i < half ? 1 : 2]) : () => r.int(0, 2))
  },
  worst: (n) => ({ paths: range(1, n).map((i) => [i, i - 1]), pets: range(0, n).map((i) => (i < n >> 1 ? 1 : 2)) }),
  approaches: [{ code: { js: `
function goodPaths(paths, pets) {
  const n = pets.length, links = pets.map(() => []);
  for (const [a, b] of paths) {
    links[a].push(b);
    links[b].push(a);
  }
  const above = Array(n).fill(-1), order = [0];
  for (const v of order) {
    for (const w of links[v]) {
      if (w !== above[v]) {
        above[w] = v;
        order.push(w);
      }
    }
  }
  const dogs = pets.map((p) => (p === 1 ? 1 : 0));
  const cats = pets.map((p) => (p === 2 ? 1 : 0));
  const allDogs = pets.filter((p) => p === 1).length;
  const allCats = pets.filter((p) => p === 2).length;
  let good = 0;                                   //@ begin
  for (let i = n - 1; i > 0; i--) {
    const v = order[i];
    const below = dogs[v] === 0 || cats[v] === 0; //@ check
    const rest = dogs[v] === allDogs || cats[v] === allCats; //@ check
    if (below && rest) good++;                    //@ good
    dogs[above[v]] += dogs[v];                    //@ hand
    cats[above[v]] += cats[v];                    //@ hand
  }
  return good;                                    //@ end
}
` } }],
}
