// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const days = (n) => (n === 1 ? '1 day' : `${n} days`)
const sumOf = (list, a, b) => list.slice(a, b).reduce((s, x) => s + x, 0)
export default {
  level: 'hard',
  sections: ['sliding-window', 'arrays'],
  call: {
    name: 'bestAverage',
    takes: {
      profits: { type: 'int[]', label: 'Profit of each day', min: -10000, max: 10000, least: 1, upTo: 100000, most: 8 },
      k: { type: 'int', label: 'Fewest days, k', min: 1, max: 100000, most: 8 },
    },
    gives: 'double',
    valid: ({ profits, k }) => (k <= profits.length ? undefined : `Fewest days: there are only ${days(profits.length)} in the list.`),
  },
  examples: [
    { in: { profits: [5, 1, 9, 3, 2, 8], k: 3 }, out: 5.5, why: 'The last four days make 22, which is 5.5 a day. The best three days in a row, 5, 1 and 9, only reach 5.' },
    { in: { profits: [-2, -6, -5, -1], k: 2 }, out: -3, why: 'Every stretch loses money. The last two days lose 6 together, 3 a day, and nothing is better than that.' },
    { in: { profits: [1, 4, 4, 0, 3], k: 1 }, out: 4, why: 'One day is enough here, so it is the best single day.' },
  ],
  hidden: [
    { name: 'A single day', in: { profits: [-3], k: 1 }, breaks: 'Beginning with a best average of 0. The only stretch there is loses 3.', catches: ['Begins with a best average of 0'] },
    { name: 'All days are needed', in: { profits: [4, -1, 6, 2], k: 4 }, breaks: 'A window that stops one day too early. Only the whole list has four days, 11 / 4 = 2.75.', catches: ['Lets in a stretch of k − 1 days'] },
    { name: 'A weak day in the middle', in: { profits: [1, 5, 5, 0, 5, 5, 1], k: 3 }, breaks: 'Stopping at the best three days, 11 / 3 = 3.67. The five days in the middle make 4 a day, although one of them earns nothing.', catches: ['Tries only stretches of exactly k days', 'Takes the stretch with the largest sum', 'Adds days only while the average grows'] },
    { name: 'Two good days with a gap', in: { profits: [1, 7, 1, 7, 1], k: 2 }, breaks: 'Growing the best two days by neighbours that help. Both neighbours are weak, but behind one of them stands another 7.', catches: ['Adds days only while the average grows'] },
    { name: 'Largest profit and loss', in: { profits: [10000, -10000, 10000], k: 2 }, breaks: 'Two days always cancel out here. Only all three leave something over, 10,000 / 3.', catches: ['Tries only stretches of exactly k days'] },
    { name: 'Largest size, k is small', size: 100000, make: 'random', breaks: 'Trying every stretch from every day, 5 billion of them, although k is small.', catches: ['every-stretch'] },
    { name: 'Largest size, k is a third of it', size: 100000, make: (r, n) => ({ profits: r.ints(n, -10000, 10000), k: Math.floor(n / 3) }), breaks: 'Trying all lengths from k to 2k. That is quick for a small k, here it makes more than a billion sums.', catches: ['every-stretch', 'up-to-twice-k'] },
    { name: 'Largest size, better every day', size: 100000, make: (r, n) => ({ profits: range(0, n).map((i) => Math.floor(i / 5) - 10000), k: n >> 1 }), want: ({ profits, k }) => sumOf(profits, profits.length - k, profits.length) / k, breaks: 'A search that stops before it has seen the end. The last half of the days is the best stretch.', catches: ['every-stretch', 'up-to-twice-k'] },
    { name: 'Largest size, one more or one less', size: 100000, make: 'worst', want: ({ k }) => 1 / k, breaks: 'Ending the halving too early. Profit and loss of 1 take turns, and the best average is as small as 0.00003.', catches: ['every-stretch', 'up-to-twice-k', 'Stops halving too early'] },
    { name: 'Largest size, all days needed', size: 100000, make: (r, n) => ({ profits: r.ints(n, -10000, 10000), k: n }), want: ({ profits }) => sumOf(profits, 0, profits.length) / profits.length, breaks: 'Starting from days that leave no room for k more. Only one stretch has all 100,000 days, and it begins on the very first day.', catches: ['every-stretch', 'up-to-twice-k'] },
  ],
  random(r, n = r.int(1, 8)) {
    if (n > 8) return { profits: r.ints(n, -10000, 10000), k: r.int(5, Math.min(12, n)) }
    const high = r.pick([3, 9]), low = r.chance(0.2) ? -1 : high
    return { profits: r.ints(n, -9, low), k: r.int(1, r.chance(0.5) ? n : Math.ceil(n / 2)) }
  },
  worst(n) { return { profits: range(0, n).map((i) => (i % 2 ? -1 : 1)), k: Math.floor(n / 6) * 2 + 1 } },
  approaches: [{ code: { js: `
function bestAverage(profits, k) {
  let lo = Infinity, hi = -Infinity;               //@ begin
  for (const profit of profits) {
    lo = Math.min(lo, profit);                     //@ begin
    hi = Math.max(hi, profit);                     //@ begin
  }
  for (let round = 0; round < 40; round++) {
    const guess = (lo + hi) / 2;                   //@ guess
    if (canReach(profits, k, guess)) lo = guess;   //@ yes
    else hi = guess;                               //@ no
  }
  return lo;                                       //@ done
}

function canReach(profits, k, guess) {
  let total = 0, early = 0, lowest = 0;
  for (let i = 0; i < profits.length; i++) {
    total += profits[i] - guess;                   //@ add
    if (i >= k) {
      early += profits[i - k] - guess;             //@ early
      if (early < lowest) lowest = early;          //@ lower
    }
    if (i >= k - 1 && total >= lowest) return true;   //@ found
  }
  return false;
}
` } }],
}
