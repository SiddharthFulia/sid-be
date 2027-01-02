// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97]
const LIMIT = 9000000000000000
const limitFor = (n) => (n >= 18 ? LIMIT : Math.floor(LIMIT ** (n / 18)))
const GROW = {
  python: `
def grow(buttons, limit):
    rows = [1]
    for p in buttons:
        most = limit // p
        for x in rows:                   # new rows are read as well
            if x <= most:
                rows.append(x * p)       #@ grow
    return rows
`,
  js: `
function grow(buttons, limit) {
  const rows = [1];
  for (const p of buttons) {
    const most = Math.floor(limit / p);
    for (let i = 0; i < rows.length; i++) {   // new rows are read as well
      if (rows[i] <= most) rows.push(rows[i] * p);   //@ grow
    }
  }
  return rows;
}
`,
  java: (step) => `
  static long[] grow(int[] buttons, ${step === 2 ? 'int from, ' : ''}long limit) {
    long[] rows = {1};
    int size = 1;
    for (int b = ${step === 2 ? 'from' : '0'}; b < buttons.length; b${step === 2 ? ' += 2' : '++'}) {
      long most = limit / buttons[b];
      for (int i = 0; i < size; i++) {   // new rows are read as well
        if (rows[i] > most) continue;
        if (size == rows.length) rows = Arrays.copyOf(rows, 2 * size);
        rows[size++] = rows[i] * buttons[b];   //@ grow
      }
    }
    return Arrays.copyOf(rows, size);
  }
`,
  cpp: (step) => `
vector<long long> grow(const vector<int>& buttons, ${step === 2 ? 'size_t from, ' : ''}long long limit) {
  vector<long long> rows = {1};
  for (size_t b = ${step === 2 ? 'from' : '0'}; b < buttons.size(); b${step === 2 ? ' += 2' : '++'}) {
    long long most = limit / buttons[b];
    for (size_t i = 0; i < rows.size(); i++) {   // new rows are read as well
      if (rows[i] <= most) rows.push_back(rows[i] * buttons[b]);   //@ grow
    }
  }
  return rows;
}
`,
}
export default {
  level: 'very hard',
  sections: ['offline-methods', 'binary-search'],
  call: {
    name: 'longestRow',
    takes: {
      buttons: { type: 'int[]', label: 'Numbers on the buttons', min: 2, max: 97, least: 1, upTo: 18, most: 4 },
      limit: { type: 'long', label: 'Longest row allowed', min: 1, max: LIMIT, most: 100 },
    },
    gives: 'long[]',
    valid: ({ buttons }) => (buttons.some((p) => !PRIMES.includes(p)) ? 'Only prime numbers below 100 can stand on a button.' : new Set(buttons).size < buttons.length ? 'Each prime number stands on one button only.' : undefined),
  },
  examples: [
    { in: { buttons: [2, 5, 7, 11], limit: 45 }, out: [44, 18], why: '44 is 2 · 2 · 11. The number 45 would need a 3. The lengths are 1, 2, 4, 5, 7, 8, 10, 11, 14, 16, 20, 22, 25, 28, 32, 35, 40 and 44.' },
    { in: { buttons: [5, 3], limit: 50 }, out: [45, 8], why: '45 is 3 · 3 · 5. The other lengths are 1, 3, 5, 9, 15, 25 and 27. To press the 5 twice first leads to 25, and no button fits after that.' },
    { in: { buttons: [13], limit: 12 }, out: [1, 1], why: 'The only button makes 13 tiles of the one, and that is too long. So the single tile stays.' },
  ],
  hidden: [
    { name: 'Room for one tile', in: { buttons: [2, 3], limit: 1 }, breaks: 'Returning nothing because no button fits. The single tile is there from the beginning, so there is one length.', catches: ['Returns nothing when no button fits'] },
    { name: 'Every button is too large', in: { buttons: [97, 89], limit: 80 }, breaks: 'Believing that at least one button can be pressed. Here the answer is the single tile again.', catches: ['Returns nothing when no button fits'] },
    { name: 'The limit is hit exactly', in: { buttons: [7], limit: 49 }, breaks: 'Allowing only rows that are shorter than the limit. 7 · 7 is 49, and that still fits.', catches: ['Stays below the limit'] },
    { name: 'Small steps reach further', in: { buttons: [2, 7], limit: 33 }, breaks: 'Always pressing the largest button that fits. It leads to 7, 14 and 28, but five times the 2 gives 32.', catches: ['Always the largest button that fits'] },
    { name: 'Powers of two', in: { buttons: [2], limit: 1100 }, breaks: 'Sorting the lengths as texts. 8 comes after 64 and after 512 then, and it takes the place of the largest.', catches: ['Sorts as text', 'Each button only once'] },
    { name: 'Three large primes', in: { buttons: [89, 97, 83], limit: 7387 }, breaks: 'Pressing a button once at most. 83 · 89 is the limit itself, but 83 · 83 is a length as well.', catches: ['Each button only once', 'Stays below the limit'] },
    { name: 'Buttons in a wild order', in: { buttons: [13, 2, 11, 3, 7], limit: 2000 }, breaks: 'Taking the last pair that fits instead of the best one. The largest part of one half leaves a lot of room.', catches: ['Keeps the last one instead of the best', 'Always the largest button that fits'] },
    { name: 'A limit beyond 32 bits', in: { buttons: [3, 2], limit: 5000000000 }, breaks: 'Reading the limit into 32 bits. Of 5,000,000,000 only 705,032,704 is left then.', catches: ['Cuts the limit to 32 bits', 'Sorts as text'] },
    { name: 'The 18 smallest primes', size: 18, make: 'worst', want: ({ limit, buttons }) => (limit === LIMIT && buttons.length === 18 ? [LIMIT, 401445611] : undefined), breaks: 'A list of all lengths. There are 401,445,611 of them, more than three gigabytes.', catches: ['multiply-them-all-out', 'Cuts the limit to 32 bits'] },
    { name: 'One tile less room', size: 18, make: (r, n) => ({ buttons: r.shuffle(PRIMES.slice(0, Math.min(n, 18))), limit: limitFor(n) - 1 }), breaks: 'Comparing with decimal numbers that are off by one. Here the limit itself cannot be reached any more.', catches: ['multiply-them-all-out', 'Each button only once'] },
    { name: 'Two buttons and a large limit', size: 18, make: (r, n) => ({ buttons: [2, 3], limit: limitFor(n) - r.int(0, Math.floor(limitFor(n) / 10)) }), breaks: 'Multiplying a length of one half by one of the other. With both near the limit 64 bits are too few.', catches: ['Cuts the limit to 32 bits', 'Keeps the last one instead of the best'] },
    { name: 'Only large primes', size: 18, make: (r, n) => ({ buttons: r.shuffle(PRIMES.slice(-Math.min(n, 18))), limit: limitFor(n) - r.int(0, Math.floor(limitFor(n) / 10)) }), breaks: 'Pressing the largest button as long as it fits. What is left at the end is a large gap.', catches: ['Always the largest button that fits'] },
    { name: 'Many buttons, by chance', size: 18, make: 'random', breaks: 'Every way that visits all lengths one by one.', catches: ['multiply-them-all-out', 'Keeps the last one instead of the best'] },
  ],
  random: (r, size) => {
    if (!size) { const buttons = r.shuffle(PRIMES.slice(0, 7)).slice(0, r.int(1, 4)); let limit = r.int(1, 100); if (r.chance(0.3)) { limit = 1; for (let i = r.int(1, 3); i; i--) { const p = r.pick(buttons); if (limit * p <= 100) limit *= p } } return { buttons, limit } }
    const k = Math.min(size, 18), small = Math.min(k, 6), top = limitFor(size)
    return { buttons: r.shuffle([...PRIMES.slice(0, small), ...r.shuffle(PRIMES.slice(6)).slice(0, k - small)]), limit: r.int(Math.ceil(top * 0.8), top) }
  },
  worst: (n) => ({ buttons: PRIMES.slice(0, Math.min(n, 18)), limit: limitFor(n) }),
  approaches: [{ code: { js: `${GROW.js}
function longestRow(buttons, limit) {
  const keys = [...buttons].sort((a, b) => a - b);
  const half = (from) => grow(keys.filter((_, i) => i % 2 === from), limit);
  const first = Float64Array.from(half(0)).sort();    //@ halves sort
  const second = Float64Array.from(half(1)).sort();   //@ halves sort
  let fit = first.length, count = 0, best = 0;
  for (const x of second) {
    const most = Math.floor(limit / x);
    while (first[fit - 1] > most) {
      fit--;                             //@ move
    }
    count += fit;                        //@ count
    best = Math.max(best, x * first[fit - 1]);   //@ count
  }
  return [best, count];                  //@ end
}
` } }],
}
