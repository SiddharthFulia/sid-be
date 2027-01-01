// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
export default {
  level: 'medium',
  call: {
    name: 'cheapestWater',
    takes: {
      wells: { type: 'int[]', label: 'Price of a well at each house', min: 1, max: 100000, least: 1, upTo: 10000, most: 7 },
      pipes: { type: 'int[][]', label: 'Pipes (a, b, price)', min: 0, max: 100000, least: 0, upTo: 30000, most: 9 },
    },
    gives: 'int',
    valid({ wells, pipes }) {
      for (const p of pipes) {
        if (p.length !== 3) return 'Each pipe needs two houses and a price, such as [0, 3, 7].'
        if (p[0] >= wells.length || p[1] >= wells.length) return `There is no house ${Math.max(p[0], p[1])}. The last one is ${wells.length - 1}.`
        if (p[0] === p[1]) return `A pipe leads from house ${p[0]} to itself.`
        if (p[2] < 1) return 'A pipe costs at least 1.'
      }
    },
  },
  examples: [
    { in: { wells: [4, 3, 8, 2, 7], pipes: [[2, 3, 7], [0, 1, 1], [4, 0, 9], [3, 4, 5], [1, 2, 6]] }, out: 17, why: 'Wells at 1 and 3 cost 3 + 2. Pipes from 1 to 0, from 1 to 2 and from 3 to 4 cost 1 + 6 + 5. Together that is 17.' },
    { in: { wells: [9, 9, 5], pipes: [[0, 1, 2]] }, out: 16, why: 'No pipe leads to house 2, so it needs the well for 5. The houses 0 and 1 share a well for 9 and a pipe for 2.' },
    { in: { wells: [3, 4, 3], pipes: [[0, 1, 8], [1, 2, 6]] }, out: 10, why: 'All pipes are dearer than the wells. Each house digs its own.' },
  ],
  cases: [
    { name: 'One house', in: { wells: [100000], pipes: [] } },
    { name: 'No pipes at all', in: { wells: [5, 2, 9, 4], pipes: [] } },
    { name: 'One well for the whole village', in: { wells: [50, 40, 60, 45], pipes: [[0, 1, 3], [1, 2, 4], [2, 3, 2], [3, 0, 5]] } },
    { name: 'A pipe that costs as much as a well', in: { wells: [6, 6, 6], pipes: [[0, 1, 6], [1, 2, 6]] } },
    { name: 'Two offers between the same houses', in: { wells: [7, 8], pipes: [[0, 1, 5], [1, 0, 2]] } },
    { name: 'The cheap well lies at the end', in: { wells: [20, 20, 20, 20, 1], pipes: [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 4, 4]] } },
    { name: 'Two halves of a village', in: { wells: [9, 3, 9, 4, 9, 9], pipes: [[0, 1, 2], [1, 2, 2], [3, 4, 2], [4, 5, 2], [2, 3, 5], [0, 5, 6]] } },
    { name: 'A ring of cheap pipes', in: { wells: [9, 8, 7, 6], pipes: [[0, 1, 1], [1, 2, 1], [2, 0, 1], [2, 3, 9]] } },
  ],
  large: [1000, 10000],
  random(r, n = r.int(1, 6)) {
    const big = n > 7, pipes = [], m = big ? 3 * n : r.int(0, Math.min(8, (n * (n - 1)) / 2))
    for (let t = 0; pipes.length < m && t < 6 * m; t++) { const a = r.int(0, n - 1), b = big ? Math.min(n - 1, r.int(Math.max(0, a - 50), a + 50)) : r.int(0, n - 1); if (a !== b && (big || !pipes.some((p) => p.slice(0, 2).includes(a) && p.slice(0, 2).includes(b)))) pipes.push([a, b, big ? r.int(1, 100000) : r.int(1, 9)]) }
    return { wells: r.list(n, () => (big ? r.int(1, 100000) : r.int(1, 12))), pipes }
  },
  worst: (n) => ({ wells: Array.from({ length: n }, (_, i) => 100000 - i), pipes: Array.from({ length: 3 * n }, (_, i) => { const a = i % n, b = (a * 7 + 1 + Math.floor(i / n)) % n; return [a, a === b ? (a + 1) % n : b, 90000 - ((i * 31) % 80000)] }).filter(([a, b]) => a !== b) }),
  approaches: [{ code: { js: `
function cheapestWater(wells, pipes) {
  const n = wells.length, water = n;              //@ begin
  const links = wells.map((price, house) => [house, water, price]);   //@ begin
  for (const pipe of pipes) links.push(pipe);
  links.sort((x, y) => x[2] - y[2]);

  const parent = Array.from({ length: n + 1 }, (_, i) => i);   //@ begin
  const top = (x) => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };

  let total = 0;
  for (const [a, b, price] of links) {
    const p = top(a), q = top(b);
    if (p === q) continue;                        //@ ring
    parent[p] = q;                                //@ take
    total += price;                               //@ take
  }
  return total;                                   //@ end
}
` } }],
}
