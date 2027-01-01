// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const VALLEY = [[0, 1, 4], [2, 3, 4], [0, 2, 8], [1, 3, 9], [0, 4, 2], [1, 4, 3], [4, 6, 1], [6, 5, 2], [5, 2, 2], [5, 3, 3]]
const connected = (n, roads) => { const seen = new Set([0]); for (const x of seen) for (const [a, b] of roads) { if (a === x) seen.add(b); if (b === x) seen.add(a) } return seen.size === n }
function valley(n, count, int, many) {
  const roads = [], used = new Set(), put = (a, b) => { const k = Math.min(a, b) * n + Math.max(a, b); if (a !== b && !used.has(k)) { used.add(k); roads.push([a, b, int(1, 20)]) } }
  for (let i = 1; i < n; i++) put(i, int(Math.max(0, i - 6), i - 1))
  while (roads.length < Math.min(many, n * (n - 1) / 2)) put(int(0, n - 1), int(0, n - 1))
  const important = []
  while (important.length < count) { const x = int(0, n - 1); if (!important.includes(x)) important.push(x) }
  return { n, roads, important }
}
export default {
  level: 'very hard',
  sections: ['shortest-paths', 'dp-advanced'],
  call: {
    name: 'fewestHours',
    takes: {
      n: { type: 'int', label: 'Places', min: 2, max: 50, most: 7 },
      roads: { type: 'int[][]', label: 'Roads (a, b, hours)', min: 0, max: 49, least: 1, upTo: 150, most: 11 },
      important: { type: 'int[]', label: 'Important places', min: 0, max: 49, least: 2, upTo: 5, most: 4 },
    },
    gives: 'int',
    valid({ n, roads, important }) {
      if (roads.some((s) => s.length !== 3)) return 'Each road needs two places and its hours, such as [0, 3, 4].'
      if (roads.some(([a, b]) => a === b)) return 'A road has to join two different places.'
      const far = [...roads.flatMap(([a, b]) => [a, b]), ...important].find((x) => x >= n)
      if (far !== undefined) return `There is no place ${far}. With ${n} places the last one is ${n - 1}.`
      if (roads.some((s) => s[2] < 1 || s[2] > 20)) return 'A road takes 1 to 20 hours of work.'
      if (new Set(roads.map(([a, b]) => Math.min(a, b) * n + Math.max(a, b))).size < roads.length) return 'Between two places there may be only one road.'
      if (new Set(important).size < important.length) return 'Name each important place only once.'
      if (!connected(n, roads)) return 'From every place there has to be a way to every other one.'
    },
  },
  examples: [
    { in: { n: 7, roads: VALLEY, important: [0, 1, 2, 3] }, out: 13, why: 'A and B meet at E, C and D meet at F, and between them the crew clears E–G and G–F: 2 + 3 + 1 + 2 + 2 + 3 hours. The places E, F and G are not important, but it pays to go there.' },
    { in: { n: 5, roads: [[0, 1, 6], [1, 2, 7], [0, 2, 5], [0, 3, 3], [1, 3, 4], [2, 3, 3], [3, 4, 1]], important: [2, 0, 1] }, out: 10, why: 'All three roads to D take 3 + 4 + 3 hours. Two of the direct roads would take at least 5 + 6. The road to E stays blocked, because nobody has to go there.' },
    { in: { n: 4, roads: [[0, 1, 9], [0, 2, 2], [2, 3, 2], [3, 1, 3]], important: [1, 0] }, out: 7, why: 'With two important places it is the shortest way between them: B, D, C, A with 3 + 2 + 2 hours.' },
  ],
  hidden: [
    { name: 'A single road', in: { n: 2, roads: [[1, 0, 20]], important: [0, 1] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'All places are important', in: { n: 4, roads: [[0, 1, 3], [1, 2, 8], [2, 3, 1], [3, 0, 6], [0, 2, 4]], important: [3, 1, 0, 2] }, breaks: 'Code that lets all ways meet at one single place.', catches: ['Lets all ways meet at one single place'] },
    { name: 'A star, the middle is not important', in: { n: 5, roads: [[4, 0, 5], [4, 1, 6], [4, 2, 7], [4, 3, 8]], important: [0, 1, 2, 3] }, breaks: 'Code that connects the important places by shortest ways only.', catches: ['Connects the important places by shortest ways only'] },
    { name: 'An important place on the way', in: { n: 5, roads: [[0, 1, 2], [1, 2, 3], [2, 3, 4], [3, 4, 5]], important: [0, 2, 4] }, breaks: 'The smaller of two values where the larger one is meant, or the other way round.' },
    { name: 'A hub that costs too much', in: { n: 5, roads: [[0, 1, 5], [1, 2, 5], [2, 3, 5], [4, 0, 4], [4, 1, 4], [4, 2, 4], [4, 3, 4]], important: [0, 1, 2] }, breaks: 'Code that takes the cheapest network of all places and then cuts off what is not needed.', catches: ['Cheapest network of all places, then cuts off what is not needed'] },
    { name: 'One hour at a hub', in: { n: 4, roads: [[0, 1, 5], [1, 2, 5], [0, 2, 5], [3, 0, 3], [3, 1, 3], [3, 2, 3]], important: [0, 1, 2] }, breaks: 'Code that always joins the nearest important place to what is cleared so far.', catches: ['Connects the important places by shortest ways only', 'Always joins the nearest important place to what is cleared so far'] },
    { name: 'Five important places', in: { n: 8, roads: [[0, 5, 2], [1, 5, 2], [5, 6, 2], [2, 6, 3], [6, 7, 2], [3, 7, 2], [4, 7, 2], [0, 1, 3], [3, 4, 3], [1, 2, 6], [2, 3, 6]], important: [0, 1, 2, 3, 4] }, breaks: 'Code that always joins the nearest important place to what is cleared so far, or that lets all ways meet at one single place.', catches: ['Connects the important places by shortest ways only', 'Always joins the nearest important place to what is cleared so far', 'Lets all ways meet at one single place'] },
    { name: 'Random, size 50', size: 50, make: 'random', breaks: 'Ways that are right but too slow. “Try which other places to use” runs out of time here.', catches: ['try-the-other-places', 'Connects the important places by shortest ways only', 'Always joins the nearest important place to what is cleared so far', 'Lets all ways meet at one single place', 'Cheapest network of all places, then cuts off what is not needed'] },
    { name: 'Hardest, size 50', size: 50, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try which other places to use” runs out of time here.', catches: ['try-the-other-places', 'Connects the important places by shortest ways only', 'Always joins the nearest important place to what is cleared so far', 'Lets all ways meet at one single place', 'Cheapest network of all places, then cuts off what is not needed'] },
  ],
  random(r, n) {
    if (n === undefined) { const size = r.int(4, 7); return valley(size, r.int(2, Math.min(4, size - 1)), (a, b) => r.int(a, b), size - 1 + r.int(1, 4)) }
    return valley(Math.max(6, n), 5, (a, b) => r.int(a, b), 2 * n)
  },
  worst(n) {
    let seed = 11
    const int = (a, b) => { seed = (seed * 1103515245 + 12345) % 2147483648; return a + (Math.floor(seed / 65536) % (b - a + 1)) }
    return valley(Math.max(6, n), 5, int, 3 * n)
  },
  approaches: [{ code: { js: `
function fewestHours(n, roads, important) {
  const dist = Array.from({ length: n }, (_, a) =>
    Array.from({ length: n }, (_, b) => (a === b ? 0 : Infinity)));
  for (const [a, b, hours] of roads) dist[a][b] = dist[b][a] = hours;
  for (let mid = 0; mid < n; mid++) {
    for (let a = 0; a < n; a++) {
      for (let b = 0; b < n; b++) {
        dist[a][b] = Math.min(dist[a][b], dist[a][mid] + dist[mid][b]);   //@ dist
      }
    }
  }

  const ends = important.slice(0, -1), last = important[ends.length];
  const cost = Array.from({ length: 1 << ends.length }, () => Array(n).fill(Infinity));
  ends.forEach((x, i) => { cost[1 << i] = [...dist[x]]; });   //@ single
  for (let group = 1; group < cost.length; group++) {
    const meet = [...cost[group]];
    // every smaller group inside: 111 has 110, 101, 100, 011, 010 and 001
    for (let part = (group - 1) & group; part; part = (part - 1) & group) {
      for (let q = 0; q < n; q++) {
        const both = cost[part][q] + cost[group ^ part][q];
        meet[q] = Math.min(meet[q], both);     //@ meet
      }
    }
    for (let p = 0; p < n; p++) {
      for (let q = 0; q < n; q++) {
        cost[group][p] = Math.min(cost[group][p], meet[q] + dist[q][p]);   //@ go
      }
    }
  }
  return cost[cost.length - 1][last];          //@ end
}
` } }],
}
