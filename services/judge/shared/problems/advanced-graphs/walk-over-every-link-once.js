// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
function isRoute(got, paths, n) {
  if (got.length !== paths.length + 1) return false
  const left = new Set(paths.map(([a, b]) => Math.min(a, b) * n + Math.max(a, b)))
  return got.slice(1).every((b, i) => left.delete(Math.min(got[i], b) * n + Math.max(got[i], b)))
}
export default {
  level: 'medium',
  call: {
    name: 'rangerRoute',
    takes: {
      n: { type: 'int', label: 'Places', min: 2, max: 10000, most: 7 },
      paths: { type: 'int[][]', label: 'Paths (between, and)', min: 0, max: 9999, least: 1, upTo: 20000, most: 10 },
    },
    gives: 'int[]',
    valid({ n, paths }) {
      if (paths.some((p) => p.length !== 2)) return 'Each path needs two places, such as [0, 3].'
      if (paths.some(([a, b]) => a === b)) return 'A path has to join two different places.'
      const far = paths.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no place ${far}. With ${n} places the last one is ${n - 1}.`
      if (new Set(paths.map(([a, b]) => Math.min(a, b) * n + Math.max(a, b))).size < paths.length) return 'Between two places there may be only one path.'
    },
  },
  same: (got, want, { n, paths }) => Array.isArray(got) && (want.length ? isRoute(got, paths, n) : got.length === 0),
  examples: [
    { in: { n: 7, paths: [[4, 6], [6, 2], [2, 4], [2, 5], [5, 0], [0, 2], [3, 0], [0, 4], [4, 1]] }, out: [3, 0, 2, 4, 6, 2, 5, 0, 4, 1], why: 'Nine paths, each walked once, so there are ten places in the list. The route has to begin at 3 and end at 1, or the other way round.' },
    { in: { n: 4, paths: [[0, 1], [2, 0], [3, 0]] }, out: [], why: 'Three paths end at places from where nothing leads on. Only two of them can be the beginning and the end.' },
    { in: { n: 5, paths: [[1, 2], [2, 4], [4, 1]] }, out: [1, 2, 4, 1], why: 'A round trip. Places 0 and 3 have no path, so nobody has to go there.' },
  ],
  hidden: [
    { name: 'A single path', in: { n: 2, paths: [[1, 0]] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'Two loops that touch', in: { n: 5, paths: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 2]] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Two loops far apart', in: { n: 6, paths: [[0, 1], [1, 2], [2, 0], [3, 4], [4, 5], [5, 3]] }, breaks: 'Code that counts the odd places but not whether all paths were reached.', catches: ['Counts the odd places but not whether all paths were reached'] },
    { name: 'The odd places come late', in: { n: 5, paths: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 1]] }, breaks: 'Code that always begins at the first place.', catches: ['Always begins at the first place'] },
    { name: 'Four odd places', in: { n: 4, paths: [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]] }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'Everybody with everybody', in: { n: 5, paths: [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'A loop behind a loop', in: { n: 7, paths: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 2], [4, 5], [5, 6], [6, 4]] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Random, size 10,000', size: 10000, make: 'random', breaks: 'Ways that are right but too slow. “Try it out and go back when stuck” runs out of time here.', catches: ['try-and-go-back', 'Walks once until stuck and gives up if something is left', 'Writes the places down when it comes to them'] },
    { name: 'Hardest, size 10,000', size: 10000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try it out and go back when stuck” runs out of memory here in Python.', catches: ['try-and-go-back: python', 'Walks once until stuck and gives up if something is left', 'Writes the places down when it comes to them'] },
  ],
  random(r, n) {
    if (n > 5) {
      // Everybody is joined with the next one and the one after, so every place has four paths. Sometimes one is missing
      const mix = r.shuffle(upTo(n)), paths = upTo(n).flatMap((i) => [[mix[i], mix[(i + 1) % n]], [mix[(i + 2) % n], mix[i]]])
      return { n, paths: r.shuffle(paths).slice(n < 1000 && r.chance(0.4) ? 1 : 0) }
    }
    // A random walk that never uses a path twice, now and then with one path more
    const size = r.int(3, 6), used = new Map(), key = (a, b) => Math.min(a, b) * size + Math.max(a, b)
    let at = r.int(0, size - 1)
    for (let left = r.int(2, 7); left > 0; left--) {
      const next = upTo(size).filter((x) => x !== at && !used.has(key(at, x)))
      if (!next.length) break
      const to = r.pick(next)
      used.set(key(at, to), r.chance(0.5) ? [at, to] : [to, at])
      at = to
    }
    if (r.chance(0.35)) { const a = r.int(0, size - 2), b = r.int(a + 1, size - 1); if (!used.has(key(a, b))) used.set(key(a, b), [a, b]) }
    return { n: size, paths: r.shuffle([...used.values()]) }
  },
  worst(n) {
    const k = Math.max(3, Math.floor(n / 3)), paths = []
    for (let i = 0; i < k; i++) paths.push([i, k + 2 * i], [k + 2 * i, k + 2 * i + 1], [k + 2 * i + 1, i])
    for (let i = 0; i < k; i++) paths.push([i, (i + 1) % k])
    return { n: Math.max(n, 3 * k), paths }
  },
  approaches: [{ code: { js: `
function rangerRoute(n, paths) {
  const near = Array.from({ length: n }, () => []);
  paths.forEach(([a, b], number) => {
    near[a].push([b, number]);
    near[b].push([a, number]);
  });
  const odd = [...near.keys()].filter((place) => near[place].length % 2 === 1);   //@ odd
  if (odd.length > 2) return [];               //@ odd none

  const used = Array(paths.length).fill(false);
  const path = [odd[0] ?? paths[0][0]];
  const route = [];
  while (path.length > 0) {
    const place = path.at(-1);
    if (near[place].length > 0) {
      const [other, number] = near[place].pop();   //@ go
      if (used[number]) continue;              //@ go
      used[number] = true;
      path.push(other);                        //@ go
    } else {                                   //@ back
      route.push(path.pop());                  //@ back
    }
  }
  return route.length === paths.length + 1 ? route : [];   //@ end
}
` } }],
}
