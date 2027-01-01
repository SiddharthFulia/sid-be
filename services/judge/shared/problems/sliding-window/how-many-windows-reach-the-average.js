// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`
export default {
  level: 'easy',
  sections: ['arrays'],
  call: {
    name: 'countStretches',
    takes: {
      visitors: { type: 'int[]', label: 'Visitors per day', min: 0, max: 100000, least: 1, upTo: 300000, most: 10 },
      k: { type: 'int', label: 'Days in a stretch k', min: 1, max: 300000, most: 10 },
      goal: { type: 'int', label: 'Average to reach', min: 0, max: 100000, most: 9999 },
    },
    gives: 'int',
    valid: ({ visitors, k }) => (k > visitors.length ? `Days in a stretch k: the list has only ${days(visitors.length)}, so k can be ${visitors.length} at most.` : undefined),
  },
  examples: [
    { in: { visitors: [5, 9, 4, 5, 8, 6, 2], k: 3, goal: 6 }, out: 3, why: 'The sums of three days are 18, 18, 17, 19 and 16. An average of 6 needs 18, and three stretches have that. 17 is an average of 5.67, which is too little.' },
    { in: { visitors: [2, 9], k: 2, goal: 5 }, out: 1, why: 'The first day alone stays below 5, but both together have an average of 5.5.' },
    { in: { visitors: [3, 1, 2], k: 1, goal: 4 }, out: 0, why: 'With k = 1 each day stands alone, and none has 4 visitors.' },
  ],
  hidden: [
    { name: 'Nobody came and nobody had to', in: { visitors: [0], k: 1, goal: 0 }, breaks: 'Asking for more than the goal. An average of 0 reaches a goal of 0.', catches: ['Asks for more than the goal'] },
    { name: 'One visitor too few', in: { visitors: [5, 6, 6], k: 3, goal: 6 }, breaks: 'Rounding the average. 17 visitors on 3 days are 5.67 a day, and that is not 6.', catches: ['Rounds the average'] },
    { name: 'The first stretch is the only one', in: { visitors: [7, 7, 1, 1], k: 2, goal: 7 }, breaks: 'Starting to compare only after the window has moved. The two days with 7 come right at the beginning.', catches: ['Forgets the first stretch'] },
    { name: 'The last stretch is the only one', in: { visitors: [1, 1, 7, 9], k: 2, goal: 8 }, breaks: 'A loop that ends one stretch too early.', catches: ['Stops before the last stretch'] },
    { name: 'A strong first day', in: { visitors: [9, 0, 0, 0], k: 3, goal: 3 }, breaks: 'Comparing before the window is full. The first day alone has the 9 visitors, but it is no stretch of three days.', catches: ['Counts before the window is full'] },
    { name: 'Good days between weak ones', in: { visitors: [1, 8, 8, 1], k: 2, goal: 8 }, breaks: 'Cutting the days into blocks of two. The good stretch begins in the middle of a block.', catches: ['Cuts the days into blocks'] },
    { name: 'The same every day', in: { visitors: [4, 4, 4, 4, 4], k: 3, goal: 4 }, breaks: 'Asking for more than the goal where all three stretches meet it exactly.', catches: ['Asks for more than the goal'] },
    { name: 'One day makes up for the others', in: { visitors: [0, 9, 0, 1, 9], k: 3, goal: 3 }, breaks: 'Asking every single day to reach the goal. Only the average counts.' },
    { name: 'Thirds that make a whole', in: { visitors: [1, 2, 4, 3], k: 3, goal: 3 }, breaks: 'Moving the average instead of the sum. Each step adds and takes a third that is not quite exact, and 9 visitors on 3 days end up just below 3.', catches: ['Moves the average, not the sum'] },
    { name: 'Exact after a better one', in: { visitors: [9, 8, 4, 3], k: 3, goal: 5 }, breaks: 'Fractions again: 8, 4 and 3 are 15 and meet the goal to the point, but the tiny error is left over from the stretch before.', catches: ['Moves the average, not the sum'] },
    { name: 'Largest size, twenty days each', size: 300000, make: (r, n) => ({ visitors: r.ints(n, 0, 10), k: Math.min(20, n), goal: 5 }), breaks: 'Small slips at the edges of the window, on 299,981 stretches. Thousands of them meet the goal exactly.', catches: ['Cuts the days into blocks', 'Moves the average, not the sum', 'Asks for more than the goal'] },
    { name: 'Largest size, by chance', size: 300000, make: 'random', breaks: 'Adding up 150,000 days again for each of the 150,001 stretches.', catches: ['add-up-each', 'Keeps the sum in 32 bits'] },
    { name: 'Largest size, full house every day', size: 300000, make: (r, n) => ({ visitors: Array(n).fill(100000), k: n >> 1, goal: 100000 }), want: ({ k }) => k + 1, breaks: 'A sum in 32 bits. Here every stretch has 15 billion visitors.', catches: ['add-up-each', 'Keeps the sum in 32 bits', 'Asks for more than the goal'] },
    { name: 'Largest size, one stretch for all', size: 300000, make: (r, n) => ({ visitors: Array(n).fill(100000), k: n, goal: 100000 }), want: () => 1, breaks: 'The largest sum of all, 30 billion, and a window that never moves.', catches: ['Keeps the sum in 32 bits', 'Forgets the first stretch'] },
  ],
  random: (r, n = r.int(1, 9)) => {
    if (n <= 10) return { visitors: r.ints(n, 0, 9), k: r.int(1, n), goal: r.int(2, 6) }
    // A goal in the middle of all days, so that some stretches reach it and some don't
    const visitors = r.ints(n, 0, 100000)
    return { visitors, k: n >> 1, goal: Math.floor(visitors.reduce((a, b) => a + b, 0) / n) }
  },
  worst: (n) => ({ visitors: Array.from({ length: n }, (_, i) => (i * 7919) % 100001), k: Math.max(1, n >> 1), goal: 50000 }),
  approaches: [{ code: { js: `
function countStretches(visitors, k, goal) {
  const need = goal * k;                             //@ begin
  let sum = 0, count = 0;                            //@ begin
  for (let i = 0; i < visitors.length; i++) {
    sum += visitors[i];                              //@ enter
    if (i >= k) sum -= visitors[i - k];              //@ leave
    if (i >= k - 1 && sum >= need) count++;          //@ hit
  }
  return count;                                      //@ end
}
` } }],
}
