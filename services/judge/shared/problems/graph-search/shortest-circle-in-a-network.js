// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const FIRST = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [3, 5], [5, 6], [6, 2]]
function pointsAndLines(r, n, m) {
  const p = [2, 3, 5, 7, 11, 13, 17, 19].filter((q) => 2 * q * q <= n).at(-1), name = r.shuffle(range(0, n)), links = []
  for (let slope = 0; slope < Math.min(p, Math.floor(m / (p * p))); slope++) for (let x = 0; x < p; x++) for (let y = 0; y < p; y++) links.push([x * p + y, p * p + slope * p + ((y + slope * x) % p)])
  for (let v = 2 * p * p; v < n && links.length < m; v++) links.push([v - 1, v])
  return { n, links: r.shuffle(links).map(([a, b]) => (r.chance(0.5) ? [name[a], name[b]] : [name[b], name[a]])) }
}
export default {
  level: 'hard',
  sections: ['shortest-paths'],
  call: {
    name: 'shortestCircle',
    takes: {
      n: { type: 'int', label: 'Villages', min: 1, max: 1000, most: 8 },
      links: { type: 'int[][]', label: 'Cycle paths (two villages)', min: 0, max: 999, least: 0, upTo: 3000, most: 10 },
    },
    gives: 'int',
    valid({ n, links }) {
      if (links.some((x) => x.length !== 2 || x[0] === x[1])) return 'Each cycle path needs two different villages, such as [0, 1].'
      const far = links.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no village ${far}. With ${n} villages the last one is ${n - 1}.`
    },
  },
  examples: [
    { in: { n: 7, links: FIRST }, out: 4, why: 'The tour 2, 3, 5, 6 and back to 2 has four paths. The tour 0, 1, 2, 3, 4 has five, and the one along the outside has seven.' },
    { in: { n: 4, links: [[0, 1], [1, 2], [3, 1]] }, out: -1, why: 'All paths end in village 1. Whoever leaves it has to come back the same way.' },
    { in: { n: 4, links: [[0, 1], [1, 2], [2, 3], [3, 0], [2, 1]] }, out: 4, why: 'Two paths lead from 1 to 2. To go by one and back by the other comes through two villages only, and that is no round tour.' },
  ],
  hidden: [
    { name: 'A single village', in: { n: 1, links: [] }, breaks: 'Returning the start value of the search for the smallest number. There is no path, so the answer is -1.' },
    { name: 'There and back', in: { n: 3, links: [[0, 1], [1, 2]] }, breaks: 'Looking back along the path you came by. From 1 village 0 is reached already, but this closes no tour.', catches: ['Turns round on the path it came by'] },
    { name: 'The tour lies in another group', in: { n: 6, links: [[0, 1], [3, 2], [4, 3], [2, 4]] }, breaks: 'Walking from village 0 only. It leads to 1 and no further, and the tour is among 2, 3 and 4.', catches: ['Looks only from village 0'] },
    { name: 'A long way to the tour', in: { n: 5, links: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 2]] }, breaks: 'Believing the first length. Seen from 0 the two ways to 3 and 4 have three paths each, which gives 7. But the tour has 3.', catches: ['Looks only from village 0', 'Returns the first length it finds'] },
    { name: 'Two paths to the same village', in: { n: 5, links: [[0, 1], [1, 0], [1, 2], [2, 3], [3, 4], [4, 0]] }, breaks: 'Taking a second path between 0 and 1 for a round tour of two villages.', catches: ['Takes a double path for a tour'] },
    { name: 'The short tour closes late', in: { n: 6, links: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [5, 1], [3, 0]] }, breaks: 'Measuring tours on one walk that always goes on as far as it can. From 0 to 5 it goes the long way round, and the tour 0, 1, 5 is not among those it sees.', catches: ['Measures the tours on a single deep walk'] },
    { name: 'The ring and one path across', in: { n: 7, links: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0], [6, 1]] }, breaks: 'Measuring on a single deep walk again. It goes 0, 1, 2 and on to 6, sees tours of six and seven paths, and misses 0, 1, 6.', catches: ['Measures the tours on a single deep walk'] },
    { name: 'Largest size, by chance', size: 1000, make: 'random', breaks: 'Trying every tour. With six paths at each village their number is beyond counting.', catches: ['Turns round on the path it came by', 'Returns the first length it finds'] },
    { name: 'Largest size, one tour through all', size: 1000, make: 'worst', want: ({ n }) => n, breaks: 'A start value for the best length that is too small, such as 999. The only tour comes through all 1,000 villages.', catches: ['Adds the two ways without the path between them'] },
    { name: 'Largest size, one path across', size: 1000, make: (r, n) => ({ n, links: [...range(0, n).map((x) => [x, (x + 1) % n]), [n - 1, 1]] }), want: () => 3, breaks: 'A walk that always goes on as far as it can. It comes back to villages 0 and 1 after 999 paths and never sees the tour of three.', catches: ['Measures the tours on a single deep walk'] },
    { name: 'Largest size, every tour has six or more', size: 3000, make: (r, m) => (m < 81 ? { n: 6, links: range(0, 6).map((x) => [x, (x + 1) % 6]) } : pointsAndLines(r, Math.floor(m / 3), m)), want: () => 6, breaks: 'Following all ways six paths deep. 513 villages have eight paths or more, and from each of them lead over two million such ways.', catches: ['Adds the two ways without the path between them'] },
    { name: 'A large tour, each path twice', size: 500, make: (r, n) => { const name = r.shuffle(range(0, n)); return { n, links: r.shuffle(range(0, 2 * n)).map((i) => [name[i % n], name[(i + 1) % n]]) } }, want: ({ n }) => n, breaks: 'Comparing paths instead of villages. 500 times two paths lead to the same neighbour, and no tour of two comes from that.', catches: ['Takes a double path for a tour'] },
    { name: 'Largest size, no tour', size: 1000, make: (r, n) => { const name = r.shuffle(range(0, n)); return { n, links: range(1, n).map((v) => [name[v], name[Math.floor(r.int(0, v - 1))]]) } }, want: () => -1, breaks: 'Returning 1,001 or a similar start value. All villages are connected, but there is no second way anywhere.', catches: ['Turns round on the path it came by'] },
  ],
  random(r, n) {
    if (n) return { n, links: r.list(3 * n, () => { const a = r.int(0, n - 1); return [a, (a + r.int(1, n - 1)) % n] }) }
    const few = r.int(1, 7)
    return { n: few, links: few < 2 ? [] : r.list(r.int(0, 9), () => { const a = r.int(0, few - 1); return [a, (a + r.int(1, few - 1)) % few] }) }
  },
  worst: (n) => ({ n: Math.max(3, n), links: range(0, Math.max(3, n)).map((x) => [x, (x + 1) % Math.max(3, n)]) }),
  approaches: [{ code: { js: `
function shortestCircle(n, links) {
  const near = Array.from({ length: n }, () => []);
  for (const [a, b] of links) {
    near[a].push(b);
    near[b].push(a);
  }

  let best = n + 1;
  for (let start = 0; start < n; start++) {
    const dist = Array(n).fill(-1), came = Array(n).fill(-1);    //@ start
    const queue = [start];                                       //@ start
    dist[start] = 0;                                             //@ start
    for (let i = 0; i < queue.length; i++) {
      const x = queue[i];
      if (2 * dist[x] + 1 >= best) break;                        //@ stop
      for (const y of near[x]) {
        if (dist[y] < 0) {
          dist[y] = dist[x] + 1;                                 //@ reach
          came[y] = x;                                           //@ reach
          queue.push(y);                                         //@ reach
        } else if (came[x] !== y && came[y] !== x) {
          best = Math.min(best, dist[x] + dist[y] + 1);          //@ meet
        }
      }
    }
  }
  return best <= n ? best : -1;                                  //@ end
}
` } }],
}
