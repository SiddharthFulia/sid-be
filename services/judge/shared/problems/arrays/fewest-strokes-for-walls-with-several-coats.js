// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['greedy', 'stacks-and-queues'],
  call: {
    name: 'fewestStrokes',
    takes: { coats: { type: 'int[]', label: 'Coats each wall needs', min: 0, max: 1000000000, least: 1, upTo: 200000, most: 8 } },
    gives: 'long',
  },
  examples: [
    { in: { coats: [3, 5, 2, 2, 4, 0, 1] }, out: 8, why: 'Two strokes run over the first five walls, one more over the first two, and two over the second alone. The fifth wall still needs two of its own, and the last wall one: 2 + 1 + 2 + 2 + 1 = 8.' },
    { in: { coats: [9, 7, 4] }, out: 9, why: 'All nine strokes begin at the first wall. Four of them run to the third wall, three end at the second, two cover the first one only.' },
    { in: { coats: [0, 5, 0, 5] }, out: 10, why: 'The wall between the two old ones needs no paint. No stroke may run over it, so nothing can be shared.' },
  ],
  hidden: [
    { name: 'One wall', in: { coats: [7] }, breaks: 'Only comparing walls with each other. There is no second wall here, and this one needs seven strokes.', catches: ['Forgets the first wall'] },
    { name: 'Nothing to paint', in: { coats: [0, 0, 0] }, breaks: 'Counting a stroke for every group of equal walls. Nobody has to paint at all.', catches: ['Counts each group of equal walls once'] },
    { name: 'Only higher and higher', in: { coats: [1, 3, 4, 8] }, breaks: 'Leaving out the coats of the first wall. Its stroke goes on to the end, but it has to begin somewhere.', catches: ['Forgets the first wall'] },
    { name: 'Only lower and lower', in: { coats: [8, 5, 2, 1] }, breaks: 'Paying for the way down as well. A stroke that ends costs nothing, so eight are enough.', catches: ['Adds up the falls too'] },
    { name: 'A low wall between two high ones', in: { coats: [5, 1, 4] }, breaks: 'Adding up the high walls in full. One stroke runs over all three walls and serves both of them.', catches: ['Pays for every high wall in full', 'Takes the wall that needs most'] },
    { name: 'The highest wall is twice as wide', in: { coats: [2, 6, 6, 3] }, breaks: 'Looking for walls that are higher than both neighbours. Neither of the two sixes is, and their strokes get lost.', catches: ['Misses a top of equal walls'] },
    { name: 'Two walls far apart', in: { coats: [4, 0, 0, 4] }, breaks: 'Taking the largest number. The same number of coats at two places is not the same paint.', catches: ['Takes the wall that needs most', 'Counts each group of equal walls once'] },
    { name: 'Three walls, a billion coats each', in: { coats: [1000000000, 0, 1000000000, 0, 1000000000] }, breaks: 'A sum in 32 bits. Three of the largest numbers are too much for it already.', catches: ['Adds up in 32 bits', 'Takes the wall that needs most'] },
    { name: 'Largest size, every second wall', size: 200000, make: (r, n) => ({ coats: range(0, n).map((i) => (i % 2 ? 1000000000 : 0)) }), want: ({ coats: { length: n } }) => (n >> 1) * 1000000000, breaks: 'A sum in 32 bits, and searching the lowest wall again for what is left: there is always a next wall with 0.', catches: ['lowest-first', 'Adds up in 32 bits', 'Takes the wall that needs most'] },
    { name: 'Largest size, falling', size: 200000, make: (r, n) => ({ coats: range(0, n).map((i) => 5000 * (n - i)) }), want: ({ coats }) => coats[0], breaks: 'The lowest wall is always the last one. Each search runs over everything and takes off a single wall.', catches: ['lowest-first', 'Adds up the falls too'] },
    { name: 'Largest size, all alike', size: 200000, make: (r, n) => ({ coats: Array(n).fill(1000000000) }), want: () => 1000000000, breaks: 'Searching the whole row again for each wall, although one look at two neighbours would do.', catches: ['lowest-first', 'Forgets the first wall'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'A sum in 32 bits. About 33,000,000,000,000 strokes are needed here.', catches: ['Adds up in 32 bits', 'Adds up the falls too'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ coats: n > 8 ? r.ints(n, 0, 1000000000) : r.chance(0.1) ? r.ints(n, 0, 30) : r.list(n, () => (r.chance(0.15) ? 0 : r.int(0, 5))) }),
  worst: (n) => ({ coats: range(0, n).map((i) => n - i) }),
  approaches: [{ code: { js: `
function fewestStrokes(coats) {
  let running = 0, strokes = 0;                     //@ begin
  for (const need of coats) {
    if (need > running) strokes += need - running;  //@ look more
    running = need;                                 //@ look
  }
  return strokes;                                   //@ end
}
` } }],
}
