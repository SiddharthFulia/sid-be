// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const groupsOf = (n) => `${n} ${n === 1 ? 'group' : 'groups'}`
const clocksOf = (n) => `${n} ${n === 1 ? 'clock' : 'clocks'}`
export default {
  level: 'very hard',
  sections: ['heaps', 'dp-sequences'],
  call: {
    name: 'fewestPushes',
    takes: {
      clocks: { type: 'int[]', label: 'Minutes fast', min: -1000000, max: 1000000, least: 1, upTo: 100000, most: 9 },
      x: { type: 'int', label: 'Clocks in a group x', min: 1, max: 100000, most: 9 },
      k: { type: 'int', label: 'Groups k', min: 1, max: 15, most: 3 },
    },
    gives: 'long',
    valid: ({ clocks, x, k }) => (x * k > clocks.length ? `${groupsOf(k)} of ${clocksOf(x)} need ${x * k} clocks, and there ${clocks.length === 1 ? 'is only 1' : `are only ${clocks.length}`}.` : undefined),
  },
  examples: [
    { in: { clocks: [9, -2, 4, 5, 1, 0, -1, -3], x: 3, k: 2 }, out: 7, why: '4, 5 and 1 meet at 4 after 1 + 3 pushes, 0, −1 and −3 meet at −1 after 1 + 2. The cheapest single group is 1, 0, −1 with 2 pushes, but the best one beside it costs 7.' },
    { in: { clocks: [6, 6, 6, 6, -1], x: 2, k: 2 }, out: 0, why: 'The first two are a group, and so are the next two. They touch and show the same time, which is allowed.' },
    { in: { clocks: [3, -4], x: 2, k: 1 }, out: 7, why: 'Wherever the two meet between −4 and 3, they need 7 pushes together.' },
  ],
  hidden: [
    { name: 'One clock', in: { clocks: [-5], x: 1, k: 1 }, breaks: 'Wanting the clock to be right. A group of one shows the same time as itself, so nothing has to be pushed.' },
    { name: 'The cheapest one is in the way', in: { clocks: [9, -2, 0, 0, -1, 1, -3, 8], x: 3, k: 2 }, breaks: 'Taking the cheapest window first. It leaves no cheap one beside it, and the total is twice as high.', catches: ['Takes the cheapest window first', 'Adds the cheapest windows, even if they overlap'] },
    { name: 'Cheap windows that overlap', in: { clocks: [2, 2, 2, 7, 1], x: 2, k: 2 }, breaks: 'Using the 2 in the middle for two groups. Both windows cost nothing, but they share a clock.', catches: ['Adds the cheapest windows, even if they overlap'] },
    { name: 'No clock is left over', in: { clocks: [3, -6, -6, 8, 8, 3], x: 2, k: 3 }, breaks: 'Using the two pairs that are equal already. They leave single clocks over, and there is only one way to place three groups.', catches: ['Takes the cheapest window first', 'Leaves a clock between two groups'] },
    { name: 'One clock is far off', in: { clocks: [0, 0, 12, 0, 1], x: 5, k: 1 }, breaks: 'Meeting at the average, which is 3 here. The four that nearly agree would all have to move because of one.', catches: ['Meets at the average'] },
    { name: 'Groups in the middle', in: { clocks: [4, -3, -3, 5, 5, 0], x: 2, k: 2 }, breaks: 'Cutting the row into blocks of two from the left. The good groups begin at the second and the fourth clock.', catches: ['Cuts the row into blocks'] },
    { name: 'No room for the third', in: { clocks: [4, 9, 9, 3, 0, 0, 7], x: 2, k: 3 }, breaks: 'Taking both pairs that are equal. Between and beside them no two free clocks hang side by side.', catches: ['Takes the cheapest window first', 'Adds the cheapest windows, even if they overlap'] },
    { name: 'Equal groups that touch', in: { clocks: [7, 1, 1, 1, 1, 9], x: 2, k: 2 }, breaks: 'Seeing four equal clocks as a single group. They are two groups of two, and no push is needed.', catches: ['Leaves a clock between two groups', 'Cuts the row into blocks'] },
    { name: 'Largest size, groups of three', size: 100000, make: (r, n) => ({ clocks: r.ints(n, -1000000, 1000000), x: 3, k: Math.min(15, Math.floor(n / 3)) }), breaks: 'Trying every way to place 15 groups. Their number has more than 60 digits.', catches: ['every-choice'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Sorting 12,500 clocks again for each of 87,501 windows.', catches: ['every-choice', 'sort-and-table'] },
    { name: 'Largest size, slower and slower', size: 100000, make: (r, n) => ({ clocks: range(0, n).map((i) => 1000000 - 20 * i), x: Math.max(1, n >> 2), k: Math.min(3, n) }), want: ({ x, k }) => Math.floor((x * x) / 4) * 20 * k, breaks: 'Keeping old clocks at the top of a heap. What leaves the window is always the largest one here.', catches: ['every-choice', 'sort-and-table: python, js, cpp', 'Counts in 32 bits'], near: ['sort-and-table: java'] },
    { name: 'Largest size, fifteen wild groups', size: 100000, make: (r, n) => ({ clocks: range(0, n).map((i) => (i % 2 ? 1000000 : -1000000)), x: Math.max(1, 2 * Math.floor(n / 32)), k: Math.min(15, n) }), want: ({ x, k }) => (x / 2) * 2000000 * k, breaks: 'Totals in 32 bits. Each group costs 6,250,000,000 pushes, and there are fifteen of them.', catches: ['every-choice', 'sort-and-table: python, js, cpp', 'Counts in 32 bits'], near: ['sort-and-table: java'] },
    { name: 'Largest size, all clocks one group', size: 100000, make: (r, n) => ({ clocks: r.shuffle(range(0, n).map((i) => (i % 2 ? 1000000 : -1000000))), x: n, k: 1 }), want: ({ x }) => Math.floor(x / 2) * 2000000, breaks: 'The largest answer there can be, 100,000,000,000, in a number with 32 bits.', catches: ['Counts in 32 bits'] },
  ],
  random: (r, n = r.int(1, 9)) => {
    if (n > 12) return { clocks: r.ints(n, -1000000, 1000000), x: n >> 3, k: 5 }
    const x = r.int(1, Math.min(n, 4)), top = r.pick([2, 5, 9])
    return { clocks: r.ints(n, -top, top), x, k: r.int(1, Math.min(3, Math.floor(n / x))) }
  },
  worst: (n) => ({ clocks: range(0, n).map((i) => ((i * 7919) % 2000001) - 1000000), x: Math.max(1, n >> 3), k: 3 }),
  approaches: [{ code: { js: `
// An entry is one number, (clock + 1,000,000) · n + place.
// The smaller half stores it with a minus, so that its largest is on top.
const SHIFT = 1000000;

function fewestPushes(clocks, x, k) {
  const n = clocks.length, low = [], high = [], prices = [];
  const inLow = new Array(n).fill(false);
  let lowSum = 0, highSum = 0, lowMany = 0;
  const clean = (heap, old) => {
    while (heap.length && Math.abs(heap[0]) % n <= old) take(heap);
  };
  for (let i = 0; i < n; i++) {
    if (i >= x) {                                    //@ come
      if (inLow[i - x]) { lowSum -= clocks[i - x]; lowMany--; }
      else highSum -= clocks[i - x];
    }
    clean(low, i - x);                               //@ come
    put(low, -((clocks[i] + SHIFT) * n + i));        //@ come
    const up = -take(low), place = up % n;           //@ come
    inLow[i] = true;                                 //@ come
    inLow[place] = false;                            //@ come
    lowSum += clocks[i] - clocks[place];             //@ come
    highSum += clocks[place];                        //@ come
    put(high, up);                                   //@ come
    if (lowMany < (Math.min(i + 1, x) + 1) >> 1) {   //@ come
      clean(high, i - x);
      const down = take(high), at = down % n;
      put(low, -down);
      inLow[at] = true;
      lowSum += clocks[at];
      highSum -= clocks[at];
      lowMany++;
    }
    if (i < x - 1) continue;
    clean(low, i - x);                               //@ price
    const middle = x % 2 ? clocks[-low[0] % n] : 0;  //@ price
    prices.push(highSum - lowSum + middle);          //@ price
  }
  let best = new Array(n + 1).fill(0);               //@ table
  for (let j = 0; j < k; j++) {                      //@ table
    const row = new Array(n + 1).fill(Infinity);     //@ table
    for (let end = x; end <= n; end++) {             //@ cell
      row[end] = Math.min(row[end - 1], best[end - x] + prices[end - x]);  //@ cell
    }
    best = row;
  }
  return best[n];                                    //@ end
}

function put(heap, entry) {
  let i = heap.length;
  while (i > 0 && heap[(i - 1) >> 1] > entry) {
    heap[i] = heap[(i - 1) >> 1];
    i = (i - 1) >> 1;
  }
  heap[i] = entry;
}

function take(heap) {
  const top = heap[0], entry = heap.pop(), size = heap.length;
  if (size === 0) return top;
  let i = 0;
  for (let kid = 1; kid < size; kid = 2 * i + 1) {
    if (kid + 1 < size && heap[kid + 1] < heap[kid]) kid++;
    if (heap[kid] >= entry) break;
    heap[i] = heap[kid];
    i = kid;
  }
  heap[i] = entry;
  return top;
}
` } }],
}
