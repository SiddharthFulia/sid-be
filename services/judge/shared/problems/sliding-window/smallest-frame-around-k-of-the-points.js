// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = ([x, y]) => `(${x}, ${y})`
const starsOf = (n) => (n === 1 ? '1 star' : `${n} stars`)
export default {
  level: 'very hard',
  sections: ['geometry', 'linked-lists'],
  call: {
    name: 'smallestCrop',
    takes: {
      stars: { type: 'int[][]', label: 'Places of the stars', min: -1000000, max: 1000000, least: 1, upTo: 2500, wide: 2, most: 9 },
      k: { type: 'int', label: 'Stars that have to stay', min: 1, max: 10 },
    },
    gives: 'long',
    valid({ stars, k }) {
      if (stars.some((s) => s.length !== 2)) return 'Every star needs exactly two numbers, x and y.'
      if (k > stars.length) return `There are only ${starsOf(stars.length)}, so ${k} can’t stay.`
    },
  },
  examples: [
    { in: { stars: [[5, 2], [9, 3], [0, 0], [7, 1], [8, 4], [1, 5], [6, 6], [3, 6]], k: 4 }, out: 12, why: 'The rectangle from x = 5 to 9 and from y = 1 to 4 holds (5, 2), (9, 3), (7, 1) and (8, 4). Its area is 4 · 3 = 12. Each of its sides touches another star.' },
    { in: { stars: [[2, 5], [-3, 1], [4, -2], [2, 8], [2, -6]], k: 3 }, out: 0, why: 'The stars (2, 5), (2, 8) and (2, −6) stand in one column. A rectangle around them is 14 high and 0 wide.' },
    { in: { stars: [[1, 1], [6, 3], [6, 3], [2, 7]], k: 3 }, out: 10, why: 'Two stars have the place (6, 3), and both count. Together with (1, 1) they need 5 · 2 = 10.' },
  ],
  hidden: [
    { name: 'A single star', in: { stars: [[-4, 9]], k: 1 }, breaks: 'Code that needs two stars for a frame. One star is a frame without any size.' },
    { name: 'All of them', in: { stars: [[300000, -100000], [-200000, 400000], [500000, 200000], [0, -300000]], k: 4 }, breaks: 'Ending a loop one star too early. There is only one pair of edges, from the lowest to the highest star.', catches: ['Takes two stars as opposite corners', 'Looks only to the left of the highest star', 'Works out the area in 32 bits'] },
    { name: 'Four sides, four stars', in: { stars: [[0, 3], [3, 0], [7, 4], [4, 7], [9, 9]], k: 4 }, breaks: 'Taking two stars as opposite corners. Here every corner of the best frame is empty.', catches: ['Takes two stars as opposite corners', 'Looks only to the left of the highest star', 'Leaves the lowest star in the chain'] },
    { name: 'Two at one place', in: { stars: [[8, 1], [2, 2], [2, 2], [5, 6], [9, 7]], k: 3 }, breaks: 'Throwing out stars that look the same. Two of them have the place (2, 2), and both count.', catches: ['Takes k neighbours from left to right', 'Looks only to the left of the highest star', 'Counts stars at one place once'] },
    { name: 'One above the other', in: { stars: [[4, 7], [1, 1], [4, -5], [6, 2], [4, 0]], k: 3 }, breaks: 'Leaving out frames without an area. Three stars stand in one column, so the answer is 0.', catches: ['Leaves out flat frames'] },
    { name: 'A flat row', in: { stars: [[6, 2], [0, 3], [9, 2], [-7, 2], [1, 4], [2, 5]], k: 3 }, breaks: 'Asking only for upper edges above the lower one. The best three stars lie at the same height.', catches: ['Takes k neighbours from left to right', 'Looks only to the left of the highest star', 'Leaves out flat frames'] },
    { name: 'The lowest star is in the way', in: { stars: [[3, 0], [2, 5], [4, 6], [8, 7], [3, 9]], k: 3 }, breaks: 'Leaving stars below the lower edge in the chain. They fill up windows they don’t belong to.', catches: ['Takes k neighbours from left to right', 'Takes two stars as opposite corners', 'Looks only to the left of the highest star', 'Leaves the lowest star in the chain'] },
    { name: 'In the middle of its window', in: { stars: [[1, 2], [6, 1], [3, 5], [5, 2], [9, 0], [0, 9]], k: 3 }, breaks: 'Looking only to one side of the highest star. Here its neighbours left and right belong to the frame.', catches: ['Takes k neighbours from left to right', 'Looks only to the left of the highest star', 'Leaves the lowest star in the chain'] },
    { name: 'Wide and low', in: { stars: [[-9, 0], [0, 1], [9, 0], [2, 8], [-1, 5], [1, -8]], k: 3 }, breaks: 'Taking the stars that are nearest to each other. The best frame is 18 wide and 1 high.', catches: ['Takes k neighbours from left to right', 'Takes two stars as opposite corners', 'Looks only to the left of the highest star', 'Leaves the lowest star in the chain'] },
    { name: 'The corners of the photo', in: { stars: [[-1000000, -1000000], [1000000, 1000000], [-1000000, 1000000], [1000000, -1000000]], k: 3 }, breaks: 'Working out the area in 32 bits. This one is 4 trillion.', catches: ['Works out the area in 32 bits'] },
    { name: 'Largest size, by chance', size: 2500, make: (r, n) => ({ stars: range(0, n).map(() => [r.int(-1000000, 1000000), r.int(-1000000, 1000000)]), k: Math.min(n, 10) }), breaks: 'Walking through all stars for each pair of edges. That makes 8 billion steps.', catches: ['Takes k neighbours from left to right', 'Takes two stars as opposite corners', 'Looks only to the left of the highest star', 'Leaves the lowest star in the chain', 'every-strip'] },
    { name: 'Largest size, spread evenly', size: 2500, make: (r, n) => ({ stars: r.shuffle(range(0, n).map((i) => [i * 800 - 1000000, Math.round(((i * 0.6180339887) % 1) * 2000000) - 1000000])), k: Math.min(n, 10) }), breaks: 'Hoping for a tight group of stars. They are spread so evenly that all frames of one shape hold about the same number.', catches: ['Takes k neighbours from left to right', 'Takes two stars as opposite corners', 'Looks only to the left of the highest star', 'Leaves the lowest star in the chain', 'Works out the area in 32 bits', 'every-strip'] },
    { name: 'Largest size, on a slope', size: 2500, make: (r, n) => ({ stars: r.shuffle(range(0, n).map((i) => [i * 800 - 1000000, 1000000 - i * 800])), k: Math.min(n, 10) }), want: ({ k }) => ((k - 1) * 800) ** 2, breaks: 'Looking at every window between two edges. All stars lie on one line, and each window of a strip is as wide as the next one.', catches: ['Looks only to the left of the highest star', 'every-strip'] },
    { name: 'Largest size, two columns', size: 2500, make: (r, n) => ({ stars: r.shuffle(range(0, n).map((i) => [(i * 5) % n < n / 2 ? -1000000 : 1000000, i * 800 - 1000000])), k: Math.min(n, 10) }), want: ({ stars, k }) => (stars.length > 2 * k ? 0 : undefined), breaks: 'Skipping frames without a width. Half of the stars stand exactly above each other.', catches: ['Leaves out flat frames', 'every-strip'] },
  ],
  random(r, n) {
    if (n) return { stars: range(0, n).map(() => [r.int(-1000000, 1000000), r.int(-1000000, 1000000)]), k: Math.min(n, 5) }
    const many = r.int(1, 8), top = r.pick([2, 5, 9])
    return { stars: range(0, many).map(() => [r.int(-1, top), r.int(-1, top)]), k: r.int(Math.min(many, 2), Math.min(many, 5)) }
  },
  worst: (n) => ({ stars: range(0, n).map((i) => [i * 7, (i * 89) % 97]), k: Math.min(n, 4) }),
  approaches: [{ code: { js: `
function smallestCrop(stars, k) {
  const n = stars.length;
  const up = [...stars].sort((a, b) => a[1] - b[1]);   //@ sort
  const xs = up.map((s) => s[0]), ys = up.map((s) => s[1]);
  const after = new Int32Array(n + 1), before = new Int32Array(n + 1);
  let last = n, best = Infinity;
  for (const star of up.map((_, i) => i).sort((a, b) => xs[a] - xs[b])) {
    after[last] = star;                          //@ chain
    before[star] = last;                         //@ chain
    last = star;
  }
  after[last] = n;                               //@ chain
  before[n] = last;                              //@ chain
  const west = [0], east = [0];
  for (let low = 0; low + k <= n; low++) {
    const right = after.slice(), left = before.slice();   //@ copy
    for (let high = n - 1; high >= low + k - 1; high--) {
      const x = xs[high], tall = ys[high] - ys[low];   //@ top
      const a = left[high], b = right[high];
      if (Math.abs(x - xs[low]) * tall < best) { //@ far
        let w = 1, e = 1;
        for (let s = a; s < n && w < k && (x - xs[s]) * tall < best; s = left[s]) {
          west[w++] = x - xs[s];                 //@ near
        }
        for (let s = b; s < n && e < k && (xs[s] - x) * tall < best; s = right[s]) {
          east[e++] = xs[s] - x;                 //@ near
        }
        for (let i = Math.max(0, k - e); i < w; i++) {
          const wide = west[i] + east[k - 1 - i];   //@ window
          best = Math.min(best, wide * tall);    //@ window
        }
      }
      right[a] = b;                              //@ leave
      left[b] = a;                               //@ leave
    }
    after[before[low]] = after[low];             //@ raise
    before[after[low]] = before[low];            //@ raise
  }
  return best;                                   //@ end
}
` } }],
}
