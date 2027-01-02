// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const billion = (r, n) => r.ints(n, -1000000000, 1000000000)
const noisy = (r, sound, from, many) => sound.map((x, i) => (i >= from && i < from + many ? r.int(-1000000000, 1000000000) : x))
export default {
  level: 'very hard',
  sections: ['dp-sequences'],
  call: {
    name: 'smoothestSound',
    takes: {
      sound: { type: 'int[]', label: 'Numbers of the recording', min: -1000000000, max: 1000000000, least: 1, upTo: 20000, most: 8 },
      k: { type: 'int', label: 'Most numbers to replace', min: 0, max: 20000, most: 8 },
    },
    gives: 'int',
    valid: ({ sound, k }) => (k > sound.length ? 'There are fewer numbers than replacements.' : undefined),
  },
  examples: [
    { in: { sound: [5, 8, -1, -1, -4, -3, 3], k: 2 }, out: 3, why: 'Replace the 8 by 2 and the 3 at the end by -2. Then the list is 5, 2, -1, -1, -4, -3, -2, and no jump is larger than 3.' },
    { in: { sound: [40, -7, -6, -9], k: 1 }, out: 3, why: 'The 40 becomes -7 or something near it. The jump of 3 from -6 to -9 stays, because nothing else can be replaced.' },
    { in: { sound: [2, 30, -20, 9], k: 2 }, out: 3, why: 'With 2, 4, 6, 9 the largest jump is 3. From 2 to 9 there are 7 to climb in three steps, and steps of 2 are not enough.' },
    { in: { sound: [-2, 6, 6, 1], k: 0 }, out: 8, why: 'Nothing may be replaced. So it is the largest jump of the list itself, from -2 to 6.' },
  ],
  hidden: [
    { name: 'A single number', in: { sound: [-4], k: 1 }, breaks: 'Looking for a neighbour that does not exist. The largest difference is 0 then.' },
    { name: 'All but one may be replaced', in: { sound: [30, -12, 9, -25], k: 3 }, breaks: 'Keeping the first and the last number in any case. With three replacements all become equal to the fourth.', catches: ['Keeps the first and the last number', 'Repairs the worst jump first'] },
    { name: 'A jump at each end', in: { sound: [50, 3, 4, 2, -60], k: 2 }, breaks: 'Treating the ends like the middle. A replaced number at an end has one neighbour only and costs no step.', catches: ['Keeps the first and the last number', 'Repairs the worst jump first'] },
    { name: 'Up and down evenly', in: { sound: [5, 9, 13, 17, 13, 9, 5, 40], k: 1 }, breaks: 'Rejecting two numbers that differ by exactly as much as allowed.', catches: ['Wants the bounds to grow'] },
    { name: 'Alike except in the middle', in: { sound: [6, 6, 0, 0, 6, 6], k: 2 }, breaks: 'A guess of 0. It is allowed, and then only equal numbers fit together.', catches: ['Wants the bounds to grow', 'Repairs the worst jump first'] },
    { name: 'The step is no whole number', in: { sound: [4, 90, -90, 47, 15], k: 3 }, breaks: 'Rounding down. From 4 to 15 there are four steps, and 11 : 4 has to become 3.', catches: ['Rounds the step down', 'Forgets the distance in the list'] },
    { name: 'The next one that fits is wrong', in: { sound: [4, 1, 8, 10, -15, 5, -9], k: 3 }, breaks: 'Keeping the next number that fits. A number left out on purpose can make room for two others.', catches: ['Keeps the next number that fits'] },
    { name: 'What stays lies far apart', in: { sound: [5, 7, -15, 11, -3, 7, -9, -12], k: 3 }, breaks: 'Comparing two numbers as if they were neighbours. Across a gap the sound may climb or fall in several steps.', catches: ['Forgets the distance in the list', 'Rounds the step down', 'Keeps the next number that fits'] },
    { name: 'Largest numbers', in: { sound: [1000000000, -1000000000, 1000000000, -1000000000, 1000000000], k: 1 }, breaks: 'Multiplying the guess by a distance in 32 bits. Two times 2 billion does not fit.', catches: ['Multiplies in 32 bits'] },
    { name: 'Four hundred numbers, a noisy part', size: 400, make: (r, n) => { const many = n >> 3; let x = 0; return { sound: noisy(r, range(0, n).map(() => (x += r.int(-2000000, 2000000))), many, many), k: many + Math.floor(n / 20) } }, breaks: 'Looking back at the last few numbers only. Here 50 in a row are noise, and the chain has to go on behind them.', catches: ['Looks only ten numbers back', 'Repairs the worst jump first'] },
    { name: 'Largest size, noise in the middle', size: 20000, make: (r, n) => ({ sound: noisy(r, range(0, n).map((i) => 50000 * i - 500000000), n >> 2, n >> 2), k: n >> 2 }), want: ({ sound }) => (sound.length < 9 ? undefined : 50000), breaks: 'Looking back at the last few numbers only. Between two numbers that stay there are 5,000 that go.', catches: ['changes-in-a-table', 'compare-all-pairs', 'Looks only ten numbers back'] },
    { name: 'Largest size, by chance', size: 20000, make: (r, n) => ({ sound: billion(r, n), k: n >> 2 }), breaks: 'Comparing all pairs for every guess. That makes 200 million pairs, about thirty times.', catches: ['changes-in-a-table', 'compare-all-pairs'] },
    { name: 'Largest size, falling evenly', size: 20000, make: (r, n) => { const some = Math.floor(n / 40), sound = noisy(r, range(0, n).map((i) => 900000000 - 90000 * i), n >> 1, some); for (const i of r.ints(some, 0, n - 1)) sound[i] = r.int(-1000000000, 1000000000); return { sound, k: 2 * some } }, want: ({ sound }) => (sound.length < 9 ? undefined : 90000), breaks: 'Rejecting exact steps. All numbers that stay differ by just 90,000 from one place to the next.', catches: ['changes-in-a-table', 'compare-all-pairs', 'Wants the bounds to grow'] },
    { name: 'Largest size, nothing to replace', size: 20000, make: (r, n) => ({ sound: range(0, n).map((i) => (i % 2 ? 1000000000 : -1000000000)), k: 0 }), want: () => 2000000000, breaks: 'Halving between numbers that are too large. The answer is 2 billion, and the sum of two guesses is twice that.', catches: ['compare-all-pairs'] },
    { name: 'Largest size, half may be replaced', size: 20000, make: 'worst', breaks: 'A table over all numbers and all replacements. With 10,000 replacements it has 200 million fields.', catches: ['changes-in-a-table', 'compare-all-pairs'] },
  ],
  random(r, n) {
    if (n > 8) return { sound: billion(r, n), k: r.int(0, n) }
    const many = n ?? r.int(1, 8), top = r.pick([3, 9, 30])
    return { sound: r.ints(many, -top, top), k: r.int(0, many) }
  },
  worst(n) { return { sound: range(0, n).map((i) => ((i * 618033989) % 2000000001) - 1000000000), k: n >> 1 } },
  approaches: [{ code: { js: `
function smoothestSound(sound, k) {
  let lo = 0, hi = 0;                                 //@ begin
  for (let i = 1; i < sound.length; i++) {
    hi = Math.max(hi, Math.abs(sound[i] - sound[i - 1]));
  }
  while (lo < hi) {
    const guess = Math.floor((lo + hi) / 2);          //@ guess
    if (longestChain(sound, guess) >= sound.length - k) hi = guess;   //@ yes
    else lo = guess + 1;                              //@ no
  }
  return lo;                                          //@ done
}

function longestChain(sound, guess) {
  const minus = sound.map((number, i) => guess * i - number), ends = [];
  const order = sound.map((_, i) => i).sort((i, j) => minus[i] - minus[j] || i - j);   //@ sort
  for (const i of order) {
    const plus = guess * i + sound[i];
    let from = 0, to = ends.length;
    while (from < to) {
      const middle = (from + to) >> 1;
      if (ends[middle] <= plus) from = middle + 1;
      else to = middle;
    }
    ends[from] = plus;                                //@ place longer better
  }
  return ends.length;
}
` } }],
}
