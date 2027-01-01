// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['stacks-and-queues', 'arrays'],
  call: {
    name: 'longestGoodStretch',
    takes: {
      wind: { type: 'int[]', label: 'Wind on each day', min: 0, max: 24, least: 1, upTo: 200000, most: 9 },
      k: { type: 'int', label: 'A good day has more wind than', min: 0, max: 24 },
    },
    gives: 'int',
  },
  examples: [
    { in: { wind: [5, 6, 9, 8, 3, 7], k: 6 }, out: 5, why: 'The wind of the last five days was 6, 9, 8, 3 and 7: three good days and two bad ones. With the first day as well it would be three against three.' },
    { in: { wind: [9, 3, 8, 7], k: 5 }, out: 4, why: 'Three good days and one bad one: all four days together are already such a stretch.' },
    { in: { wind: [4, 1, 4, 3, 2], k: 4 }, out: 0, why: 'The wind was never stronger than 4, so there is no good day at all.' },
  ],
  hidden: [
    { name: 'One day without wind', in: { wind: [0], k: 0 }, breaks: 'Taking a day with exactly `k` for a good one. Here 0 is not more than 0.', catches: ['Takes exactly k for enough'] },
    { name: 'One stormy day', in: { wind: [24], k: 23 }, breaks: 'Looking for stretches with as many good days as bad ones. A single good day is a stretch of its own.', catches: ['Looks for as many good days as bad ones'] },
    { name: 'Good days only', in: { wind: [9, 12, 7, 24], k: 6 }, breaks: 'Looking only for a total that is one lower. After the last day the total is 4, and the start with its 0 is farther away than the first 3.', catches: ['Looks only for a total one lower'] },
    { name: 'The wind is never strong enough', in: { wind: [24, 0, 24], k: 24 }, breaks: 'A start value of 1 for the answer, or `>=` in place of `>`. Nothing is more than 24.', catches: ['Takes exactly k for enough'] },
    { name: 'Bad days on both sides', in: { wind: [0, 8, 0], k: 4 }, breaks: 'Counting a stretch that is level. Days 0 and 1 hold one good day and one bad day, which is no lead.', catches: ['Looks for as many good days as bad ones'] },
    { name: 'The stretch begins with a bad day', in: { wind: [1, 1, 9, 9], k: 5 }, breaks: 'Letting days go as soon as the bad ones lead. The second day is bad, and still it belongs to the best stretch.', catches: ['Lets days go as soon as the bad ones lead'] },
    { name: 'The same total several times', in: { wind: [2, 2, 8, 2, 8, 2, 8], k: 5 }, breaks: 'Writing a total down again each time it comes. The total −2 is there after two, four and six days, and only the first of them gives 5 days.', catches: ['Keeps the last place of each total'] },
    { name: 'A good start, then only bad days', in: { wind: [9, 9, 9, 0, 0, 0, 0, 0], k: 3 }, breaks: 'Looking at the end of the list only. The best stretch ends after five days, when the total is 1 for the last time.' },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Reading on from every day: 20 billion additions.', catches: ['every-start', 'Keeps the last place of each total', 'Lets days go as soon as the bad ones lead'] },
    { name: 'Largest size, first bad, then good', size: 200000, make: 'worst', want: ({ wind }) => wind.length - 1 + (wind.length % 2), breaks: 'A window that only moves forward. The total falls for 100,000 days, and nearly all of them belong to the answer.', catches: ['every-start', 'Lets days go as soon as the bad ones lead'] },
    { name: 'Largest size, good and bad in turns', size: 200000, make: (r, n) => ({ wind: Array.from({ length: n }, (_, i) => (i % 2 ? 24 : 0)), k: 12 }), want: ({ wind }) => wind.length - 1 - (wind.length % 2), breaks: 'Comparing each day with all earlier totals: here only the heights 0 and −1 come, each 100,000 times.', catches: ['every-start', 'Keeps the last place of each total'] },
  ],
  random: (r, n = r.int(1, 9)) => ({ wind: r.ints(n, 0, n > 9 ? 24 : 10), k: n > 9 ? 12 : r.int(2, 8) }),
  worst: (n) => ({ wind: Array.from({ length: n }, (_, i) => (i < n >> 1 ? 3 : 20)), k: 12 }),
  approaches: [{ code: { js: `
function longestGoodStretch(wind, k) {
  const first = new Map();                         //@ begin
  let total = 0, best = 0;                         //@ begin
  for (let day = 0; day < wind.length; day++) {
    total += wind[day] > k ? 1 : -1;               //@ total
    if (!first.has(total)) first.set(total, day);  //@ note
    if (total > 0) {
      best = day + 1;                              //@ whole
    } else if (first.has(total - 1)) {
      best = Math.max(best, day - first.get(total - 1));   //@ join
    }
  }
  return best;                                     //@ end
}
` } }],
}
