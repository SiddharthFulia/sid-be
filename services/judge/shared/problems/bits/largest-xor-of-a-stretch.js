// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['search-trees'],
  call: {
    name: 'largestReading',
    takes: { posts: { type: 'int[]', label: 'Lamps of the posts', min: 0, max: 1000000000, least: 1, upTo: 50000, most: 5 } },
    gives: 'int',
  },
  examples: [
    { in: { posts: [12, 5, 16, 8, 1] }, out: 29, why: 'Switch the panel on after the first post and read it after the fourth: 5 ^ 16 ^ 8 is 29. One post more makes it 28, and with the first post it is 17.' },
    { in: { posts: [5, 1, 2] }, out: 6, why: 'All three together: 5 ^ 1 ^ 2 is 6. Only 5 and 2 would give 7, but the 1 stands between them.' },
    { in: { posts: [3, 3] }, out: 3, why: 'One of the posts alone. Both together switch everything off again.' },
  ],
  cases: [
    { name: 'A single post', in: { posts: [1] } },
    { name: 'A post that flips nothing', in: { posts: [0] } },
    { name: 'Two posts, the second alone is best', in: { posts: [4, 6] } },
    { name: 'The best is not from the start', in: { posts: [1, 3] } },
    { name: 'Two stretches are nearly as good', in: { posts: [5, 28, 4] } },
    { name: 'All posts are the same', in: { posts: [9, 9, 9, 9] } },
    { name: 'The whole line is best', in: { posts: [1, 2, 4, 8, 16] } },
    { name: 'A good beginning is in the way', in: { posts: [2, 3, 6] } },
    { name: 'The highest lamp is flipped twice', in: { posts: [3, 16, 9, 20, 6] } },
    { name: 'The largest numbers', in: { posts: [1000000000, 73741823, 536870911, 1] } },
  ],
  large: [1000, 50000],
  random: (r, n) => ({ posts: n ? r.ints(n, 0, 1000000000) : r.ints(r.int(1, 5), 0, 31) }),
  worst: (n) => ({ posts: range(0, n).map((i) => ((i * 7919) % 65536) + (i % 977 ? 0 : 536870912)) }),
  approaches: [{ code: { js: `
function largestReading(posts) {
  const readings = [0];                           //@ begin
  for (const post of posts) {
    readings.push(readings[readings.length - 1] ^ post);   //@ read
  }
  let top = 0;
  for (const x of readings) top = Math.max(top, x);   //@ top
  if (top === 0) return 0;                        //@ dark
  let lamp = 1 << (31 - Math.clz32(top));
  const on = (heap) => heap.filter((x) => (x & lamp) !== 0);
  const off = (heap) => heap.filter((x) => (x & lamp) === 0);
  let pairs = [[on(readings), off(readings)]];    //@ heaps
  let best = lamp;
  while (lamp > 1) {
    lamp >>= 1;
    const apart = [];
    for (const [a, b] of pairs) {
      apart.push([on(a), off(b)], [off(a), on(b)]);   //@ split
    }
    const good = apart.filter(([a, b]) => a.length > 0 && b.length > 0);
    if (good.length === 0) continue;              //@ off
    pairs = good;                                 //@ on
    best |= lamp;                                 //@ on
  }
  return best;                                    //@ done
}
` } }],
}
