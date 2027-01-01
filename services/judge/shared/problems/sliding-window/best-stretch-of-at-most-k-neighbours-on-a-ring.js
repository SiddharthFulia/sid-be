// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const weeksOf = (n) => `${n} ${n === 1 ? 'week' : 'weeks'}`
export default {
  level: 'hard',
  sections: ['arrays', 'stacks-and-queues'],
  call: {
    name: 'bestPermit',
    takes: {
      profit: { type: 'int[]', label: 'Result of each week', min: -1000000000, max: 1000000000, least: 1, upTo: 200000, most: 8 },
      k: { type: 'int', label: 'Weeks at most k', min: 1, max: 200000, most: 8 },
    },
    gives: 'long',
    valid: ({ profit, k }) => (k > profit.length ? `Weeks at most k: the year has only ${weeksOf(profit.length)} here, so k can be ${profit.length} at most.` : undefined),
  },
  examples: [
    { in: { profit: [4, -1, 3, -6, 2, -3, 5], k: 3 }, out: 9, why: 'The last week and the first one: 5 + 4 = 9. With −1 and 3 behind them it would be 11, but that is a permit of four weeks.' },
    { in: { profit: [-3, -8, -2, -5], k: 2 }, out: -2, why: 'Every week brings a loss. The smallest one is a single week with −2.' },
    { in: { profit: [7, -2, 9, 3], k: 1 }, out: 9, why: 'With one week only the best one counts.' },
  ],
  hidden: [
    { name: 'One week', in: { profit: [-1000000000], k: 1 }, breaks: 'Taking no permit and returning 0. At least one week has to be taken, and it costs 1,000,000,000.', catches: ['Allows a permit of no week'] },
    { name: 'Losses all year', in: { profit: [-4, -9, -3, -7], k: 3 }, breaks: 'Filling the permit up to three weeks. Each further week makes the loss larger.', catches: ['Allows a permit of no week', 'Always takes k weeks'] },
    { name: 'Over New Year', in: { profit: [5, -9, -9, -9, 6], k: 2 }, breaks: 'Ending the year with its last week. 6 and 5 are neighbours.', catches: ['Ends at New Year'] },
    { name: 'Four good weeks, a permit for two', in: { profit: [3, 3, 3, 3, -1], k: 2 }, breaks: 'Forgetting the limit, or looking back one week too far. Two weeks make 6.', catches: ['Forgets the limit', 'Lets one week too many in'] },
    { name: 'The whole year', in: { profit: [2, 3, 4], k: 3 }, breaks: 'Counting a week twice. The whole ring makes 9, and a fourth week would be one of these three again.', catches: ['Lets one week too many in'] },
    { name: 'The first week drags along', in: { profit: [5, -4, 6, 3, -9, -9], k: 3 }, breaks: 'Dropping the first week when the permit is too long, and nothing else. Without the 5 the −4 behind it has to go too.', catches: ['Drops only the oldest week'] },
    { name: 'The worst stretch is no help', in: { profit: [6, -1, 6, -1, 6, -20], k: 2 }, breaks: 'The whole year without its worst stretch. What is left has five weeks, and two are allowed.', catches: ['Forgets the limit'] },
    { name: 'More than 32 bits', in: { profit: [1000000000, 1000000000, 1000000000, -1], k: 3 }, breaks: 'A total in 32 bits. Three weeks make 3,000,000,000.', catches: ['Counts in 32 bits'] },
    { name: 'Largest size, one good month', size: 200000, make: (r, n) => { const profit = r.ints(n, -1000000000, -1); [500000000, -400000000, 600000000, 300000000].forEach((x, i) => { profit[((n >> 1) + i) % n] = x }); return { profit, k: 3 } }, want: () => 900000000, breaks: 'Losing only the oldest week, always taking three, or counting a fourth. There are losses all around four weeks in the middle, and the last two of these are best.', catches: ['Drops only the oldest week', 'Lets one week too many in', 'Always takes k weeks', 'Forgets the limit'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Trying each beginning with up to 100,000 weeks.', catches: ['from-every-week', 'Counts in 32 bits'] },
    { name: 'Largest size, good weeks only', size: 200000, make: (r, n) => ({ profit: Array(n).fill(1000000000), k: n }), want: ({ k }) => k * 1000000000, breaks: 'Searching the lowest point anew each time. The line only climbs, so all 200,000 points have to be kept.', catches: ['from-every-week', 'Lets one week too many in', 'Counts in 32 bits'] },
    { name: 'Largest size, bad weeks only', size: 200000, make: (r, n) => ({ profit: r.shuffle(range(0, n).map((i) => (i ? -r.int(2, 1000000000) : -1))), k: n }), want: () => -1, breaks: 'Keeping an old point although the line falls. One single week with −1 is the best.', catches: ['from-every-week', 'Allows a permit of no week', 'Always takes k weeks'] },
  ],
  random: (r, n = r.int(1, 8)) => (n > 10 ? { profit: r.ints(n, -1000000000, 1000000000), k: n >> 1 } : { profit: r.ints(n, -9, r.pick([9, 9, 4])), k: r.int(1, n) }),
  worst: (n) => ({ profit: Array.from({ length: n }, (_, i) => ((i * 7919) % 2003) - 1000), k: n }),
  approaches: [{ code: { js: `
function bestPermit(profit, k) {
  const n = profit.length, sums = [0], queue = [0];  //@ begin
  let head = 0, best = profit[0];                    //@ begin
  for (let end = 1; end < n + k; end++) {
    sums.push(sums[end - 1] + profit[(end - 1) % n]);  //@ sum
    if (queue[head] < end - k) head++;               //@ sum old
    best = Math.max(best, sums[end] - sums[queue[head]]);  //@ look
    while (queue.length > head && sums[queue[queue.length - 1]] >= sums[end]) {
      queue.pop();                                   //@ pop
    }
    queue.push(end);                                 //@ push
  }
  return best;                                       //@ end
}
` } }],
}
