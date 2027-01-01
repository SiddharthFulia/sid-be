// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['two-pointers', 'binary-search'],
  call: {
    name: 'longestWithinLimit',
    takes: {
      spent: { type: 'int[]', label: 'Spent on each day', min: -100000, max: 100000, least: 1, upTo: 200000, most: 8 },
      limit: { type: 'int', label: 'Limit for the whole run', min: -1000000000, max: 1000000000 },
    },
    gives: 'int',
  },
  examples: [
    { in: { spent: [9, 2, 5, -1, 4, -6, 3, 7], limit: 8 }, out: 6, why: 'Days 2 to 7 come to 2 + 5 − 1 + 4 − 6 + 3 = 7. After day 5 it was 10 and too much, but on day 6 more money came in than went out.' },
    { in: { spent: [6, -2, 3, -4, 1], limit: -3 }, out: 3, why: 'At least 3 more must have come in than went out. −2 + 3 − 4 = −3 is just enough. With the day before or the day after it is not.' },
    { in: { spent: [7, 12, 5], limit: 4 }, out: 0, why: 'Each single day is above 4, and no day brings money in.' },
  ],
  hidden: [
    { name: 'One day, exactly the limit', in: { spent: [5], limit: 5 }, breaks: 'Asking for less than the limit. A run that costs exactly the limit fits.', catches: ['Wants less than the limit'] },
    { name: 'One day, too much', in: { spent: [6], limit: 5 }, breaks: 'Believing that a single day always fits. Here no run does, and the answer is 0.', catches: ['Begins with a best of 1'] },
    { name: 'The whole book fits', in: { spent: [3, -1, 2], limit: 4 }, breaks: 'Comparing only the evenings. The total 0 before the first day is missing, and with it every run that begins on day 1.', catches: ['Forgets the total before the first day'] },
    { name: 'Money comes in on the last day', in: { spent: [4, 4, 4, -10], limit: 3 }, breaks: 'Dropping days as soon as the sum is too large. The last day brings the whole book down to 2.', catches: ['Shrinks the window as soon as it costs too much'] },
    { name: 'A limit below 0', in: { spent: [-4, -1, -3], limit: -6 }, breaks: 'Dropping days while too little has come in. The first two days miss the limit, all three together keep it.', catches: ['Shrinks the window as soon as it costs too much'] },
    { name: 'Which end goes first', in: { spent: [2, 9, -1, 3], limit: 3 }, breaks: 'Cutting off the dearer end until the rest fits. The 3 goes first then, but it belongs to the best run, together with the −1.', catches: ['Cuts off the dearer end until it fits'] },
    { name: 'A dear day in the middle', in: { spent: [3, 1, 30, 2, 2], limit: 5 }, breaks: 'Cutting off the dearer end again. It nibbles at both sides until the 30 is an end, and only a single day is left.', catches: ['Cuts off the dearer end until it fits'] },
    { name: 'Never exactly the limit', in: { spent: [2, 4, 2, 4, 2], limit: 7 }, breaks: 'Looking for a run that costs exactly the limit. All sums are even here, but two days for 6 are fine.', catches: ['Looks for exactly the limit'] },
    { name: 'The book balances itself', in: { spent: [3, -3, 0, 5, -5], limit: 0 }, breaks: 'Dropping days at the first sum above 0. Every single day that costs something is above it, and still all five fit together.', catches: ['Shrinks the window as soon as it costs too much'] },
    { name: 'Largest size, 100,000 every day', size: 200000, make: (r, n) => ({ spent: Array(n).fill(100000), limit: 1000000000 }), want: ({ spent }) => Math.min(10000, spent.length), breaks: 'Adding up in 32 bits. From day 21,475 on the total becomes negative there, and far too long runs seem to fit.', catches: ['Adds up in 32 bits', 'every-start'] },
    { name: 'Largest size, every day too much', size: 200000, make: (r, n) => ({ spent: Array(n).fill(100000), limit: 99999 }), want: () => 0, breaks: 'Trying every start to the end of the book although nothing fits. That makes 20 billion additions.', catches: ['Begins with a best of 1', 'every-start', 'Adds up in 32 bits'] },
    { name: 'Largest size, first out, then in', size: 200000, make: (r, n) => ({ spent: range(0, n).map((i) => (i < n >> 1 ? 100000 : -100000)), limit: 0 }), want: ({ spent }) => spent.length, breaks: 'Dropping days on the long way up. Only the very last day brings the sum back to the limit, and then the whole book fits.', catches: ['Shrinks the window as soon as it costs too much', 'every-start'] },
    { name: 'Largest size, money comes in daily', size: 200000, make: (r, n) => ({ spent: Array(n).fill(-100000), limit: -1000000000 }), want: ({ spent }) => (spent.length >= 10000 ? spent.length : 0), breaks: 'Dropping days until 1,000,000,000 has come in, which needs 10,000 days. All of them together keep the limit.', catches: ['Shrinks the window as soon as it costs too much', 'every-start'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Trying every start, and every rule that decides about a run before the whole book has been seen.', catches: ['Shrinks the window as soon as it costs too much', 'every-start'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ spent: r.ints(n, n > 8 ? -100000 : -9, n > 8 ? 100000 : 9), limit: n > 8 ? r.int(-2000000, 2000000) : r.int(-10, 12) }),
  worst: (n) => ({ spent: range(0, n).map((i) => (i < n >> 1 ? 5 : -5)), limit: 0 }),
  approaches: [{ code: { js: `
function longestWithinLimit(spent, limit) {
  const n = spent.length, total = [0];                        //@ total
  for (const amount of spent) total.push(total[total.length - 1] + amount);  //@ total
  const low = [...total];                                     //@ low
  for (let end = n - 1; end >= 0; end--) {                    //@ low
    low[end] = Math.min(low[end], low[end + 1]);              //@ low
  }
  let far = 0, best = 0;
  for (let start = 0; start < n; start++) {
    while (far < n && low[far + 1] <= total[start] + limit) {  //@ start
      far++;                                                  //@ on
    }
    if (far - start > best) {                                 //@ start
      best = far - start;                                     //@ best
    }
  }
  return best;                                                //@ end
}
` } }],
}
