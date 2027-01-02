// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['arrays', 'numbers'],
  call: {
    name: 'countStairs',
    takes: { tiles: { type: 'int[]', label: 'Numbers on the tiles', min: -1000000000, max: 1000000000, least: 1, upTo: 70000, most: 9 } },
    gives: 'long',
  },
  examples: [
    { in: { tiles: [5, 13, 1, 9, 5, 3, 7] }, out: 19, why: 'The 7 single tiles and the 6 pairs count. So do 5, 13, 1, 9 and 13, 1, 9, 5 and 1, 9, 5, each with the step 4, and 1, 9, 5, 3, 7 and 9, 5, 3, 7 and 5, 3, 7 with the step 2.' },
    { in: { tiles: [4, 4, 4, 4] }, out: 10, why: 'All tiles are equal, so each of the 10 stretches counts.' },
    { in: { tiles: [-6, 2, -2, 3] }, out: 8, why: '4 single tiles, 3 pairs and −6, 2, −2. Sorted, these three go up by 4 each time. Nothing with the 3 and at least two others fits.' },
  ],
  hidden: [
    { name: 'One tile', in: { tiles: [-8] }, breaks: 'Code that needs a neighbour. A single tile counts.' },
    { name: 'All the same', in: { tiles: [6, 6, 6, 6, 6, 6] }, breaks: 'Dividing by the step. It is 0 here, and all 21 stretches count.', catches: ['Counts equal tiles only up to two'] },
    { name: 'A number twice', in: { tiles: [3, 3, 5, 2, 3, 6] }, breaks: 'Trusting the largest and the smallest number alone. 3, 5, 2, 3, 6 are five tiles from 2 to 6, but 3 is there twice and 4 is missing.', catches: ['Lets a number come twice'] },
    { name: 'Equal ones inside', in: { tiles: [3, 3, 3, 4, 5, 5] }, breaks: 'Treating equal neighbours like any others. The three 3s count together, but not with the 4.', catches: ['Counts equal tiles only up to two', 'Expects the largest and the smallest on one side'] },
    { name: 'Downhill', in: { tiles: [20, 17, 14, 11, 8] }, breaks: 'Expecting numbers that go up. Sorted they do, so every stretch counts.', catches: ['Expects the largest and the smallest on one side'] },
    { name: 'A step nobody takes', in: { tiles: [0, 6, 2, 8, 4, 10] }, breaks: 'Taking the smallest difference between neighbours for the step. They are 6 and 4 apart, but the staircase has steps of 2.', catches: ['Looks at the tiles in their own order', 'Takes the smallest difference for the step', 'Expects the largest and the smallest on one side'] },
    { name: 'Below zero', in: { tiles: [-7, 5, -1, -13, 11, 2] }, breaks: 'Remainders and divisors of negative numbers. Many languages give them a minus sign.', catches: ['Looks at the tiles in their own order', 'Takes the smallest difference for the step', 'Expects the largest and the smallest on one side', 'Keeps the step of the arm that holds the largest'] },
    { name: 'The largest left, the smallest right', in: { tiles: [6, 9, 7, 8, 4, 5, 3] }, breaks: 'Looking only at cuts that have both on one side.', catches: ['Looks at the tiles in their own order', 'Expects the largest and the smallest on one side'] },
    { name: 'From end to end', in: { tiles: [1000000000, -1000000000, 0, 500000000, -500000000] }, breaks: 'Products in 32 bits. A step of 1 billion times 5 tiles is 5 billion.', catches: ['Looks at the tiles in their own order', 'Expects the largest and the smallest on one side', 'Keeps the step of the arm that holds the largest'] },
    { name: 'Steps of two kinds', in: { tiles: [12, 0, 4, 8, 2, 10, 6, 1] }, breaks: 'Keeping the first step for the whole stretch. It is 4 for the first four tiles, 2 for the first seven, and 1 with the last.', catches: ['Looks at the tiles in their own order', 'Takes the smallest difference for the step', 'Expects the largest and the smallest on one side'] },
    { name: 'Largest size, shuffled', size: 70000, make: (r, n) => ({ tiles: r.shuffle(range(0, n)) }), breaks: 'Looking at each stretch. No number is there twice, so nothing ends the search early.', catches: ['Looks at the tiles in their own order', 'Lets a number come twice', 'Takes the smallest difference for the step', 'Counts equal tiles only up to two', 'Expects the largest and the smallest on one side', 'try-every-stretch'] },
    { name: 'Largest size, uphill from end to end', size: 70000, make: (r, n) => ({ tiles: range(0, n).map((i) => 28571 * i - 1000000000) }), want: ({ tiles: { length: n } }) => (n * (n + 1)) / 2, breaks: 'Counting in 32 bits. All 2,450,035,000 stretches count.', catches: ['Lets a number come twice', 'Takes the smallest difference for the step', 'Counts equal tiles only up to two', 'Expects the largest and the smallest on one side', 'Counts in 32 bits', 'try-every-stretch'] },
    { name: 'Largest size, downhill', size: 70000, make: (r, n) => ({ tiles: range(0, n).map((i) => 300 - i) }), want: ({ tiles: { length: n } }) => (n * (n + 1)) / 2, breaks: 'Going through all partners of an arm. Each left arm has thousands of right ones that fit.', catches: ['Lets a number come twice', 'Takes the smallest difference for the step', 'Counts equal tiles only up to two', 'Expects the largest and the smallest on one side', 'Counts in 32 bits', 'try-every-stretch'] },
    { name: 'Largest size, many kinds of steps', size: 70000, make: (r, n) => { const tiles = Array(n), m = n >> 1; range(1, n + 1).sort((a, b) => (b & -b) - (a & -a)).forEach((x, i) => { tiles[m + (i % 2 ? -((i + 1) >> 1) : i >> 1)] = x }); return { tiles } }, breaks: 'Working with a single step per arm. In the middle the numbers go by 65,536, and further out the step halves again and again.', catches: ['Looks at the tiles in their own order', 'Lets a number come twice', 'Takes the smallest difference for the step', 'Counts equal tiles only up to two', 'Expects the largest and the smallest on one side', 'Keeps the step of the arm that holds the largest', 'try-every-stretch'] },
    { name: 'Largest size, all the same', size: 70000, make: (r, n) => ({ tiles: Array(n).fill(-5) }), want: ({ tiles: { length: n } }) => (n * (n + 1)) / 2, breaks: 'Counting equal tiles one stretch at a time.', catches: ['Lets a number come twice', 'Takes the smallest difference for the step', 'Counts equal tiles only up to two', 'Counts in 32 bits', 'try-every-stretch'] },
  ],
  random(r, n) {
    if (n) return { tiles: r.ints(n, -n, n) }
    const many = r.int(1, 8), kind = r.int(0, 3), step = r.pick([1, 2, 3, 5])
    if (kind === 0) return { tiles: r.ints(many, -3, 3) }
    if (kind === 1) return { tiles: r.ints(many, 0, 9).map((x) => x * step) }
    const tiles = r.shuffle(range(0, many)).map((x) => x * step - 4)
    if (kind === 3) tiles[r.int(0, many - 1)] += r.pick([1, 2, 30])
    return { tiles }
  },
  worst: (n) => ({ tiles: range(0, n).map((i) => (i % 2 ? n - i : i)) }),
  approaches: [{ code: { js: `
function countStairs(tiles) {
  const n = tiles.length, place = new Map();
  const since = new Int32Array(n), until = new Int32Array(n).fill(n);
  const gcd = (a, b) => {
    while (b) [a, b] = [b, a % b];
    return a;
  };
  let count = n;
  for (let i = 0, run = 0; i < n; i++) {
    const before = place.get(tiles[i]) ?? -1;    //@ twice
    since[i] = Math.max(i ? since[i - 1] : 0, before + 1);   //@ twice
    if (before >= 0) until[before] = i;          //@ twice
    place.set(tiles[i], i);
    run = i && tiles[i] === tiles[i - 1] ? run + 1 : 0;   //@ flat
    count += run;                                //@ flat
  }
  for (let i = n - 2; i >= 0; i--) until[i] = Math.min(until[i], until[i + 1]);   //@ twice

  const arm = (from, way, length, size) => {
    const high = [], low = [], room = [], parts = [];
    let top = tiles[from], bottom = top, before = tiles[from - way], step = 0;   //@ arm
    for (let i = 0; i < length; i++) {
      const tile = tiles[from + way * i];
      top = Math.max(top, tile);                 //@ arm
      bottom = Math.min(bottom, tile);           //@ arm
      const smaller = gcd(step, Math.abs(tile - before));   //@ arm
      if (top - bottom > smaller * size) break;  //@ far
      if (smaller !== step) parts.push({ step: smaller, start: i, stop: i });   //@ part
      step = smaller;
      before = tile;
      parts[parts.length - 1].stop = i + 1;
      high.push(top);                            //@ arm
      low.push(bottom);                          //@ arm
      room.push(way < 0 ? until[from - i] - from - 1 : from - since[from + i]);   //@ room
    }
    return { high, low, room, parts };
  };
  const pairs = (mine, other) => {
    for (const a of mine.parts) {
      for (const b of other.parts) {
        const step = gcd(a.step, b.step), seen = new Map();   //@ step
        const add = (j, by) => {
          const key = other.low[j] + step * j;
          seen.set(key, (seen.get(key) ?? 0) + by);
        };
        let head = b.start, tail = b.start;
        for (let i = a.start; i < a.stop; i++) {
          const top = mine.high[i], bottom = mine.low[i];
          const limit = Math.max(b.start, Math.min(b.stop, mine.room[i]));   //@ limit
          const j = (top - bottom) / step - i - 1;   //@ same
          const inside = j >= b.start && j < limit;   //@ same
          if (inside && other.high[j] < top && other.low[j] > bottom) count++;   //@ same
          while (tail < limit && other.high[tail] < top) add(tail++, 1);   //@ enter
          while (tail > limit) add(--tail, -1);  //@ limit
          while (head < b.stop && other.low[head] > bottom) add(head++, -1);   //@ leave
          if (head < tail) count += seen.get(top - step * (i + 1)) ?? 0;   //@ apart
        }
      }
    }
  };
  const cut = (low, high) => {
    if (high - low === 2 && tiles[low] !== tiles[low + 1]) count++;   //@ two
    if (high - low < 3) return;
    const mid = (low + high) >> 1;               //@ cut
    cut(low, mid);                               //@ cut
    cut(mid, high);                              //@ cut
    const west = mid - Math.max(low, since[mid]);
    const east = Math.min(high, until[mid - 1]) - mid;
    const left = arm(mid - 1, -1, west, high - low), right = arm(mid, 1, east, high - low);
    pairs(left, right);
    pairs(right, left);
  };
  cut(0, n);
  return count;                                  //@ end
}
` } }],
}
