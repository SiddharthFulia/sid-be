// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const some = (k, one) => (k === 1 ? `1 ${one}` : `${k} ${one}s`)
const table = (rows, cols, number) => range(0, rows).map((r) => range(0, cols).map((c) => number(r, c)))
const far = ([a, b], [r, c]) => Math.abs(a - r) + Math.abs(b - c)
const mixed = (r, n) => { const all = r.shuffle(range(1, n * n + 1)); return table(n, n, (i, k) => all[i * n + k]) }
const along = ({ posts }) => {
  const at = []
  posts.forEach((row, r) => row.forEach((x, c) => { at[x] = [r, c] }))
  return at.slice(2).reduce((sum, p, i) => sum + far(at[i + 1], p), 0)
}
export default {
  level: 'very hard',
  sections: ['dp-advanced', 'offline-methods'],
  call: {
    name: 'fewestSteps',
    takes: {
      posts: { type: 'int[][]', label: 'Numbers of the stamps', min: 1, max: 250000, least: 1, upTo: 500, most: 5 },
      last: { type: 'int', label: 'Last number', min: 1, max: 250000 },
    },
    gives: 'int',
    valid({ posts }) {
      const cols = posts[0].length
      if (!cols || posts.some((row) => row.length !== cols)) return 'Stamps: all rows need the same number of posts, at least one.'
      if (cols > 500) return 'Stamps: at most 500 posts in a row.'
    },
  },
  examples: [
    { in: { posts: [[1, 5, 2, 2, 2], [1, 4, 5, 2, 4], [5, 1, 5, 5, 3], [3, 5, 5, 4, 3]], last: 3 }, out: 5, why: 'Begin in row 1, column 0. The 2 in the same row is 3 steps away, and from there the 3 in row 2, column 4 takes 2 more.' },
    { in: { posts: [[3, 1, 2, 2, 3]], last: 3 }, out: 3, why: 'To the first 2 and back to the 3 on the left takes 1 + 2 steps. To the second 2 and on to the 3 on the right takes 2 + 1.' },
    { in: { posts: [[1, 3], [4, 1]], last: 4 }, out: -1, why: 'No post has a 2, so the card ends after the first stamp.' },
  ],
  hidden: [
    { name: 'A single post', in: { posts: [[1]], last: 1 }, breaks: 'Looking for a next stamp. One is enough here, so you take no step at all.' },
    { name: 'One row', in: { posts: [[3, 2, 4, 1, 4, 4, 2, 3, 3, 4]], last: 4 }, breaks: 'Asking only for posts in rows above or below. Everything happens in the same row.', catches: ['Leaves out posts in the same row'] },
    { name: 'One column', in: { posts: [[3], [3], [2], [4], [1], [1], [5], [2]], last: 3 }, breaks: 'Going down only. From the 1 in the middle the way up is the better one.', catches: ['Looks only at posts above'] },
    { name: 'The stamp in the middle is missing', in: { posts: [[1, 1, 3], [4, 3, 4]], last: 4 }, breaks: 'Going from 1 straight to 3 because no 2 is there. The card cannot be filled.', catches: ['Passes over a missing stamp'] },
    { name: 'The last stamp is missing', in: { posts: [[2, 1], [1, 2], [3, 3]], last: 4 }, breaks: 'Stopping at the largest number in the park. The card asks for a 4, and 3 is not enough.', catches: ['Passes over a missing stamp'] },
    { name: 'The first stamp is missing', in: { posts: [[2, 3], [3, 2]], last: 2 }, breaks: 'Beginning at the lowest number there is. Without a 1 no card can be begun.', catches: ['Passes over a missing stamp'] },
    { name: 'A longer first part', in: { posts: [[4, 4, 2, 4], [4, 4, 1, 4], [4, 4, 4, 4], [4, 2, 4, 4], [3, 4, 4, 4]], last: 3 }, breaks: 'Going on from the nearest 2 only. The other one is 2 steps further from the start and much nearer to the 3.', catches: ['Goes on only from the cheapest posts'] },
    { name: 'Three places to begin', in: { posts: [[1, 4, 1, 4, 1], [4, 4, 4, 4, 4], [2, 4, 4, 4, 4]], last: 2 }, breaks: 'Keeping only one of several posts that are equally good. Each of the three is the best one in its own part of the park.', catches: ['Drops posts without counting the columns'] },
    { name: 'Up and to the left', in: { posts: [[3, 4, 4, 4], [4, 4, 2, 4], [4, 4, 4, 1]], last: 3 }, breaks: 'Passing on steps only to the right and down. This walk goes the other way each time.', catches: ['Looks only at posts above'] },
    { name: 'Twenty rows of twenty', size: 20, make: (r, n) => ({ posts: table(n, n, () => r.int(1, 8)), last: 7 }), breaks: 'Taking the smallest of the four sums with plus and minus. With the wrong sign a far post looks like a near one.', catches: ['Takes the smallest of four sums', 'Drops posts without counting the columns'] },
    { name: 'One very long row', size: 500, make: (r, n) => ({ posts: table(1, n, () => r.int(1, 6)), last: 6 }), breaks: 'Mixing up rows and columns. The park has 500 columns, but just one row.', catches: ['Leaves out posts in the same row'] },
    { name: 'Largest size, two stamps', size: 500, make: 'worst', breaks: 'Comparing each 1 with each 2. There are about 125,000 of both, so that makes more than 15 billion pairs.', catches: ['every-pair'] },
    { name: 'Largest size, five stamps', size: 500, make: 'random', breaks: 'Comparing all pairs of two neighbouring numbers. Four times 2.5 billion pairs are still too many.', catches: ['every-pair'] },
    { name: 'Largest size, 300 of each', size: 500, make: (r, n) => { const all = r.shuffle(range(0, n * n)), each = Math.ceil(n * 0.6); return { posts: table(n, n, (i, k) => 1 + Math.floor(all[i * n + k] / each)), last: Math.ceil((n * n) / each) } }, breaks: 'Filling a map of the whole park for every number. With 834 numbers that makes more than 200 million squares, some of them four times.', catches: ['every-pair: python'] },
    { name: 'Largest size, each number once', size: 500, make: (r, n) => ({ posts: mixed(r, n), last: n * n }), want: along, breaks: 'Doing any work for all columns or rows at each number. There are 250,000 numbers, and each has a single post.' },
  ],
  random(r, n) {
    if (n) return { posts: table(n, n, () => r.int(1, 5)), last: 5 }
    const rows = r.int(1, 5), cols = r.int(1, 6), most = r.int(1, 5)
    return { posts: table(rows, cols, () => r.int(1, most)), last: r.chance(0.8) ? r.int(1, most) : most + 1 }
  },
  worst: (n) => ({ posts: table(n, n, (i, k) => 1 + (((i * 7919 + k * 104729 + i * k) >> 2) & 1)), last: 2 }),
  approaches: [{ code: { js: `
function firstFrom(cols, c) {                        // the first column that is not before c
  let low = 0, high = cols.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (cols[mid] < c) low = mid + 1;
    else high = mid;
  }
  return low;
}

function carry(old, steps, fresh, best, way) {
  const cols = [], keys = [];                        // the line, sorted by column
  const place = (k, size) => (way > 0 ? k : size - 1 - k);
  let j = 0;
  for (let k = 0; k < fresh.length; k++) {
    const i = place(k, fresh.length), [r, c] = fresh[i];
    while (j < old.length && old[place(j, old.length)][0] * way <= r * way) {      //@ join
      const from = place(j++, old.length), [a, b] = old[from];     //@ join
      const key = steps[from] - a * way;             //@ join
      let right = firstFrom(cols, b), left = right;  //@ join
      while (right < cols.length && key + cols[right] - b <= keys[right]) {
        right++;                                     //@ drop
      }
      while (left > 0 && key + b - cols[left - 1] <= keys[left - 1]) {
        left--;                                      //@ drop
      }
      cols.splice(left, right - left, b);            //@ join
      keys.splice(left, right - left, key);          //@ join
    }
    const at = firstFrom(cols, c);                   //@ ask
    if (at < cols.length) {                          //@ ask
      best[i] = Math.min(best[i], keys[at] + cols[at] - c + r * way);      //@ ask
    }
    if (at > 0) {                                    //@ ask
      best[i] = Math.min(best[i], keys[at - 1] + c - cols[at - 1] + r * way);      //@ ask
    }
  }
}

function fewestSteps(posts, last) {
  const places = Array.from({ length: last + 1 }, () => []);       //@ sort
  for (let r = 0; r < posts.length; r++) {           //@ sort
    for (let c = 0; c < posts[r].length; c++) {      //@ sort
      if (posts[r][c] <= last) places[posts[r][c]].push([r, c]);   //@ sort
    }
  }
  for (let x = 1; x <= last; x++) {
    if (places[x].length === 0) return -1;           //@ missing
  }
  let steps = places[1].map(() => 0);                //@ begin
  for (let stamp = 2; stamp <= last; stamp++) {
    const best = places[stamp].map(() => Infinity);
    carry(places[stamp - 1], steps, places[stamp], best, 1);       // down
    carry(places[stamp - 1], steps, places[stamp], best, -1);      // up
    steps = best;
  }
  return steps.reduce((a, b) => Math.min(a, b));     //@ end
}
` } }],
}
