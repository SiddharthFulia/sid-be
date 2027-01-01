// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const gapOf = ([a, b], { changes, goal }) => Math.abs(Math.abs(changes.slice(a, b + 1).reduce((s, x) => s + x, 0)) - goal)
export default {
  level: 'hard',
  sections: ['arrays', 'sorting'],
  call: {
    name: 'daysThatFit',
    takes: {
      changes: { type: 'int[]', label: 'Change on each day', min: -10000, max: 10000, least: 1, upTo: 200000, most: 8 },
      goal: { type: 'int', label: 'Remembered change', min: 0, max: 2000000000 },
    },
    gives: 'int[]',
  },
  same: (got, want, input) => Array.isArray(got) && got.length === 2 && got.every(Number.isInteger) && got[0] >= 0 && got[0] <= got[1] && got[1] < input.changes.length && gapOf(got, input) === gapOf(want, input),
  examples: [
    { in: { changes: [-8, 6, -7, -7, 2, -8], goal: 11 }, out: [2, 4], why: 'Days 2 to 4 make -7 - 7 + 2 = -12. Without the minus that is 12, only 1 away from 11. The best stretch with a plus is day 1 alone with 6.' },
    { in: { changes: [3, 5, 2], goal: 9 }, out: [0, 1], why: '3 + 5 = 8 is 1 away from 9. All three days make 10, which is just as close. So [0, 2] is right as well.' },
    { in: { changes: [6, -2, 5, -3, 4], goal: 0 }, out: [1, 3], why: '-2 + 5 - 3 = 0. After these three days there is exactly as much money in the box as before.' },
  ],
  hidden: [
    { name: 'A single day', in: { changes: [-5], goal: 2 }, breaks: 'Taking no day at all. An empty stretch would be 2 away and the only day is 3 away, but at least one day is asked for.', catches: ['Takes no day at all', 'Gives the day after the last one'] },
    { name: 'All days together', in: { changes: [2, 3, 4, 1], goal: 10 }, breaks: 'Leaving out the sum before the first day, which is 0. Without it no stretch can begin on day 0.', catches: ['Forgets the 0 before the first day'] },
    { name: 'The first day alone', in: { changes: [8, 1, 1, 2], goal: 8 }, breaks: 'Leaving out the 0 in front once more. Only day 0 makes exactly 8, and all days behind it make 4.', catches: ['Forgets the 0 before the first day', 'Gives the day after the last one'] },
    { name: 'Money was only taken out', in: { changes: [-3, -4, -2], goal: 7 }, breaks: 'Looking for a sum of 7 only. Here -7 is what fits, and the smaller sum belongs to the later day.', catches: ['Looks only for a plus', 'Takes the ends in the order of the sums'] },
    { name: 'Back to where it was', in: { changes: [9, 5, -5, 8], goal: 0 }, breaks: 'Comparing a sum with itself. That gives 0 as well, but without a single day. Days 1 and 2 cancel each other out.', catches: ['Takes no day at all'] },
    { name: 'Just a little too much', in: { changes: [1, 12, 30], goal: 11 }, breaks: 'Keeping only sums up to the goal. 12 is 1 too much, and the best one below the goal is 1, which is 10 away.', catches: ['Never goes above the goal'] },
    { name: 'A loss before the right day', in: { changes: [8, -6, 7, -4], goal: 7 }, breaks: 'A window that lets go of days only while its sum is too large. It keeps the -6 and never looks at day 2 alone, which makes 7.', catches: ['Moves a window over the days'] },
    { name: 'A goal far out of reach', in: { changes: [10000, -10000, 10000], goal: 2000000000 }, breaks: 'Starting with a best distance that is too small, or answering only when the goal is met. No stretch makes more than 10,000.' },
    { name: 'Nothing ever changed', in: { changes: [0, 0, 0], goal: 5 }, breaks: 'Moving both pointers to the same place when all sums are equal. Every stretch is right here, but it has to have a day.' },
    { name: 'Largest size, more every day', size: 200000, make: (r, n) => ({ changes: Array(n).fill(10000), goal: 10000 * (n >> 1) }), want: ({ changes }) => [0, (changes.length >> 1) - 1], breaks: 'Adding up every stretch. There are 20 billion, and half of all days in a row make exactly 1,000,000,000.', catches: ['every-stretch'] },
    { name: 'Largest size, less every day', size: 200000, make: (r, n) => ({ changes: Array(n).fill(-10000), goal: 10000 * n }), want: ({ changes }) => [0, changes.length - 1], breaks: 'Sorting the sums and then taking the smaller one as the earlier one. Here it is the last, and only all days together fit.', catches: ['every-stretch', 'Looks only for a plus', 'Takes the ends in the order of the sums', 'Forgets the 0 before the first day'] },
    { name: 'Largest size, only two different sums', size: 200000, make: (r, n) => ({ changes: range(0, n).map((i) => (i % 2 ? -1 : 1)), goal: 5 }), want: () => [0, 0], breaks: 'A pointer that waits for the next different sum. The box holds 0 or 1 all the time, each of them 100,000 times.', catches: ['every-stretch'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Comparing each pair of sums. With sorted sums one walk over them is enough.', catches: ['every-stretch'] },
  ],
  random: (r, n = r.int(1, 8)) => (n > 8 ? { changes: r.ints(n, -10000, 10000), goal: r.int(0, 3000000) } : { changes: r.ints(n, -9, 9), goal: r.int(0, 20) }),
  worst: (n) => ({ changes: range(0, n).map((i) => ((i * 7919) % 2001) - 1000), goal: 1500 }),
  approaches: [{ code: { js: `
function daysThatFit(changes, goal) {
  const sums = [0];                                       //@ sums
  for (let i = 0; i < changes.length; i++) sums.push(sums[i] + changes[i]);  //@ sums
  const order = sums.map((_, i) => i).sort((a, b) => sums[a] - sums[b]);  //@ sort
  let low = 0, high = 1;                                  //@ begin
  let best = Infinity, days = [0, 0];                     //@ begin
  while (high < order.length) {
    const change = sums[order[high]] - sums[order[low]];  //@ measure
    const off = Math.abs(change - goal);                  //@ measure
    if (off < best) {
      const a = order[low], b = order[high];              //@ keep
      best = off;                                         //@ keep
      days = a < b ? [a, b - 1] : [b, a - 1];             //@ keep
    }
    if (change < goal) high++;                            //@ more
    else low++;                                           //@ less
    if (low === high) high++;                             //@ apart
  }
  return days;                                            //@ end
}
` } }],
}
