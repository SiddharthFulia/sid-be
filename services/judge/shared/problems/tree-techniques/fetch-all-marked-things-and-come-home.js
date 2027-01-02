// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function garden(paths) {
  const n = paths.length + 1, links = range(0, n).map(() => []), back = Array(n).fill(-1), far = Array(n).fill(0), order = [0], met = Array(n).fill(false)
  for (const [a, b, m] of paths) { links[a]?.push([b, m]); links[b]?.push([a, m]) }
  met[0] = true
  for (const v of order) for (const [w, m] of links[v]) if (!met[w]) { met[w] = true; back[w] = v; far[w] = m; order.push(w) }
  return { n, back, far, order }
}
function laid(r, before, lies) {
  const n = before.length, names = [0, ...r.shuffle(range(1, n))], most = n > 9 ? 1000 : 9
  return {
    paths: r.shuffle(range(1, n).map((i) => (r.chance(0.5) ? [names[i], names[before[i]], r.int(1, most)] : [names[before[i]], names[i], r.int(1, most)]))),
    tools: r.shuffle(range(0, n).filter(lies).map((i) => names[i])),
  }
}
export default {
  level: 'easy',
  sections: ['graph-search'],
  call: {
    name: 'fetchTools',
    takes: {
      paths: { type: 'int[][]', label: 'Paths: from, to, metres', min: 0, max: 99999, least: 0, upTo: 99999, most: 8 },
      tools: { type: 'int[]', label: 'Places with a tool', min: 0, max: 99999, least: 0, upTo: 100000, most: 8 },
    },
    gives: 'int',
    valid({ paths, tools }) {
      const n = paths.length + 1
      if (paths.some((p) => p.length !== 3)) return 'Each path needs three numbers: two places and the metres.'
      if (paths.some(([a, b]) => a >= n || b >= n)) return `With ${n - 1} ${n === 2 ? 'path' : 'paths'} the last place is number ${n - 1}.`
      if (paths.some(([, , m]) => m < 1 || m > 1000)) return 'A path is 1 to 1,000 metres long.'
      if (tools.some((v) => v >= n)) return `Tools: the last place is number ${n - 1}.`
      if (new Set(tools).size < tools.length) return 'Each place with a tool is listed once.'
      return garden(paths).order.length < n ? 'The paths form a ring somewhere, or a place cannot be reached.' : undefined
    },
  },
  examples: [
    { in: { paths: [[0, 3, 4], [3, 1, 2], [6, 3, 5], [0, 2, 3], [2, 5, 6], [5, 4, 1], [6, 7, 2]], tools: [6, 1, 5] }, out: 40, why: 'You need the paths of 4, 2 and 5 metres on one side, and those of 3 and 6 metres on the other. Together they are 20 metres, and you walk each of them out and back. Nothing lies at 4 and 7, so you do not go there.' },
    { in: { paths: [[2, 1, 4], [0, 2, 5]], tools: [1] }, out: 18, why: 'The tool lies behind place 2. So it is 9 metres out and 9 metres back.' },
    { in: { paths: [[1, 0, 7], [1, 2, 3]], tools: [0] }, out: 0, why: 'The only tool lies right at the shed. You do not have to walk at all.' },
  ],
  hidden: [
    { name: 'Nothing but the shed', in: { paths: [], tools: [] }, breaks: 'Looking for a path where there is none.' },
    { name: 'Nothing lies about', in: { paths: [[0, 1, 8], [1, 2, 1000]], tools: [] }, breaks: 'Walking through the whole garden in any case. Without tools you stay in the shed.', catches: ['Walks every path'] },
    { name: 'Two tools on one way', in: { paths: [[0, 1, 3], [1, 2, 4]], tools: [2, 1] }, breaks: 'Going home with each tool. You pass the first one anyway.', catches: ['Brings each tool home by itself'] },
    { name: 'A long way through empty places', in: { paths: [[0, 1, 2], [1, 2, 2], [2, 3, 2]], tools: [3] }, breaks: 'Counting only the path right before a tool. The places in between are empty, but you have to go through them.', catches: ['Counts only the path right before a tool'] },
    { name: 'Coming home as well', in: { paths: [[0, 1, 5], [0, 2, 9]], tools: [1, 2] }, breaks: 'Stopping at the last tool. You have to come back to the shed with it.', catches: ['Does not come home from the last tool'] },
    { name: 'The far end first', in: { paths: [[2, 0, 4], [1, 2, 6]], tools: [1] }, breaks: 'Believing that the first place of each pair is the one nearer to the shed.', catches: ['Takes the first of each pair for the nearer one'] },
    { name: 'Short and long paths', in: { paths: [[0, 1, 1], [1, 2, 1000], [0, 3, 2]], tools: [2, 3] }, breaks: 'Counting the paths and not their metres.', catches: ['Counts paths and not metres'] },
    { name: 'Five hundred by chance', size: 500, make: (r, n) => laid(r, range(0, n).map((i) => (i ? r.int(Math.max(0, i - 15), i - 1) : -1)), () => r.chance(0.1)), breaks: 'Every one of these slips once more, in a garden where the numbers say nothing about the distance.', catches: ['Walks every path', 'Brings each tool home by itself', 'Counts only the path right before a tool', 'Does not come home from the last tool', 'Counts paths and not metres'] },
    { name: 'Largest size, one long way', size: 100000, make: (r, n) => laid(r, range(-1, n - 1), () => true), breaks: 'Going all the way to the shed from each of 100,000 tools. Or a function that calls itself that often.', catches: ['all-the-way-from-each-tool'] },
    { name: 'Largest size, a bush at the far end', size: 100000, make: (r, n) => laid(r, range(-1, n - 1).map((p) => Math.min(p, n >> 1)), (i) => i > n >> 1), breaks: 'Going the same 50,000 paths again for each of 50,000 tools.', catches: ['all-the-way-from-each-tool'] },
    { name: 'Largest size, all around the shed', size: 100000, make: (r, n) => laid(r, range(-1, n - 1).map((p) => Math.min(p, 0)), () => r.chance(0.5)), breaks: 'Searching through all paths of the shed again for each tool. There are 99,999.' },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => laid(r, range(0, n).map((i) => (i ? r.int(Math.max(0, i - 400), i - 1) : -1)), () => r.chance(0.3)), breaks: 'A path that is counted twice, or one that is forgotten, somewhere among 99,999.' },
  ],
  random(r, n = r.int(1, 8)) {
    const near = r.chance(0.5), many = r.pick([0.2, 0.5])
    return laid(r, range(0, n).map((i) => (i ? r.int(near ? Math.max(0, i - 2) : 0, i - 1) : -1)), () => r.chance(many))
  },
  worst: (n) => ({ paths: range(1, n).map((i) => [Math.min(i - 1, n >> 1), i, 1]), tools: range(Math.min((n >> 1) + 1, n - 1), n) }),
  approaches: [{ code: { js: `
function fetchTools(paths, tools) {
  const n = paths.length + 1;
  const links = Array.from({ length: n }, () => []);
  for (const [a, b, metres] of paths) {
    links[a].push([b, metres]);
    links[b].push([a, metres]);
  }
  const back = Array(n).fill(-1), far = Array(n).fill(0), order = [0];
  for (const v of order) {
    for (const [w, metres] of links[v]) {
      if (w !== back[v]) {
        back[w] = v;
        far[w] = metres;
        order.push(w);
      }
    }
  }
  const known = Array(n).fill(false);
  known[0] = true;
  let sum = 0;                                    //@ begin
  for (let v of tools) {
    while (!known[v]) {                           //@ stop
      known[v] = true;
      sum += far[v];                              //@ walk
      v = back[v];                                //@ walk
    }
  }
  return 2 * sum;                                 //@ end
}
` } }],
}
