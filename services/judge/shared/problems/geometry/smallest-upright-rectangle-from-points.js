// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (p) => `(${p[0]}, ${p[1]})`
const size = (a, b) => Math.abs(a[0] - b[0]) * Math.abs(a[1] - b[1])
export default {
  level: 'medium',
  call: {
    name: 'smallestPen',
    takes: { posts: { type: 'int[][]', label: 'Places of the posts', min: -30000000, max: 30000000, least: 1, upTo: 1000, wide: 2, most: 9 } },
    gives: 'long',
    valid({ posts }) {
      if (posts.some((p) => p.length !== 2)) return 'Every post needs exactly two numbers, x and y.'
      if (new Set(posts.map(String)).size < posts.length) return 'Two posts are at the same place. Give each place once.'
    },
  },
  examples: [
    { in: { posts: [[6, 3], [1, 1], [8, 5], [1, 5], [6, 5], [8, 1], [6, 1]] }, out: 8, why: 'The posts at x = 6 and x = 8 with y = 1 and y = 5 make a pen of 2 · 4. A pen of 2 · 2 fails, because no post stands at (8, 3).' },
    { in: { posts: [[4, 0], [8, 4], [4, 8], [0, 4], [4, 4]] }, out: 0, why: 'The four outer posts form a square, but it stands on its tip. There is no pen with level sides.' },
    { in: { posts: [[0, 0], [0, 3], [4, 1], [9, 0], [9, 3]] }, out: 27, why: 'The only pen reaches from x = 0 to x = 9. The post between them does no harm.' },
  ],
  cases: [
    { name: 'A single post', in: { posts: [[5, 5]] } },
    { name: 'Three corners of a pen', in: { posts: [[2, 1], [7, 1], [7, 6]] } },
    { name: 'All in one row', in: { posts: [[1, 4], [9, 4], [3, 4], [6, 4]] } },
    { name: 'The same heights in three columns', in: { posts: [[0, 1], [0, 6], [5, 1], [5, 6], [7, 1], [7, 6]] } },
    { name: 'Two columns with others in between', in: { posts: [[8, 6], [3, 2], [1, 6], [5, 6], [1, 0], [8, 0]] } },
    { name: 'Long and thin beats short and thick', in: { posts: [[0, 0], [9, 0], [0, 1], [9, 1], [4, 3], [8, 3], [4, 7], [8, 7]] } },
    { name: 'Three by three posts', in: { posts: [[3, 0], [0, 5], [7, 1], [0, 0], [3, 5], [7, 5], [0, 1], [7, 0], [3, 1]] } },
    { name: 'Below zero', in: { posts: [[-6, -2], [-1, -9], [-6, -9], [-1, -2], [2, -9]] } },
    { name: 'The largest meadow', in: { posts: [[-30000000, 30000000], [30000000, 30000000], [0, 0], [30000000, -30000000], [-30000000, -30000000]] } },
  ],
  large: [200, 1000],
  random(r, n) {
    const lines = (many) => { const out = new Set(); while (out.size < many) out.add(n ? r.int(-30000000, 30000000) : r.int(0, 9)); return [...out] }
    const side = n ? Math.ceil(2 * Math.sqrt(n)) : 4, xs = lines(side), ys = lines(side)
    const places = r.shuffle(xs.flatMap((x) => ys.map((y) => [x, y])))
    return { posts: places.slice(0, n ?? r.int(3, 9)) }
  },
  worst: (n) => ({ posts: range(0, n).map((i) => { const k = (i * 7) % n, half = Math.ceil(n / 2); return k < half ? [-29000000, 50000 * (k - 250) + ((k * k) % 997)] : [29000000 - (k === n - 1 ? 1 : 0), 50000 * (k - half - 250) + (((k - half) * (k - half)) % 997)] }).filter((p, i, all) => all.findIndex((q) => q[0] === p[0] && q[1] === p[1]) === i) }),
  approaches: [{ code: { js: `
function smallestPen(posts) {
  const columns = new Map();
  for (const [x, y] of posts) columns.set(x, [...(columns.get(x) ?? []), y]);
  const last = new Map();
  let best = 0;
  for (const x of [...columns.keys()].sort((a, b) => a - b)) {   //@ sort
    const heights = columns.get(x).sort((a, b) => a - b);        //@ column
    for (let j = 1; j < heights.length; j++) {
      for (let i = 0; i < j; i++) {
        const low = heights[i], high = heights[j];
        const pair = low * 100000000 + high;   // one number for both
        if (last.has(pair)) {                //@ pair
          const area = (x - last.get(pair)) * (high - low);
          if (best === 0 || area < best) best = area;            //@ area
        }
        last.set(pair, x);                   //@ note
      }
    }
  }
  return best;                               //@ end
}
` } }],
}
