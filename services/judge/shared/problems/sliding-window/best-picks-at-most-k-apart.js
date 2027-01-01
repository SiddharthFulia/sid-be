// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['dp-sequences', 'stacks-and-queues'],
  call: {
    name: 'bestSeason',
    takes: {
      days: { type: 'int[]', label: 'What each day brings', min: -10000, max: 10000, least: 1, upTo: 200000, most: 10 },
      k: { type: 'int', label: 'Days to the next one at most k', min: 1, max: 200000, most: 10 },
    },
    gives: 'int',
  },
  examples: [
    { in: { days: [-1, 5, -9, 6, -7, -3, -2, 4, -6], k: 3 }, out: 13, why: 'Counted from 0, the days 1, 3, 6 and 7 bring 5 + 6 − 2 + 4 = 13. From day 3 to day 7 it is too far, so she has to come once in between, and day 6 costs the least.' },
    { in: { days: [3, -8, 2], k: 1 }, out: 3, why: 'With k = 1 she can’t leave out the 8 she loses. Coming only on the first day is better than all three days.' },
    { in: { days: [-4, -6, -2, -7, -3], k: 2 }, out: -2, why: 'Every day is a loss, but she has to come once. The third day costs the least.' },
  ],
  hidden: [
    { name: 'One day with a loss', in: { days: [-5], k: 1 }, breaks: 'Staying at home for the whole season. She has to come once, so the answer is below zero.', catches: ['Stays at home all season'] },
    { name: 'A bad day in front', in: { days: [-8, 3, 4], k: 3 }, breaks: 'Going on from a sum below zero. Beginning anew on the second day is better.', catches: ['Drags old losses along'] },
    { name: 'The best day is too far back', in: { days: [10, -9, -9, -9, 2], k: 2 }, breaks: 'Remembering the best sum so far without looking when it was. From the first 10 to the 2 at the end it is four days, and that is too long.', catches: ['Forgets how long she stayed away'] },
    { name: 'Exactly k days later', in: { days: [5, -9, -9, 4], k: 3 }, breaks: 'A window that is one day too short. Three days are allowed, so 5 and 4 go together.', catches: ['Comes back one day too early'] },
    { name: 'One day more than k', in: { days: [5, -9, -9, 8], k: 2 }, breaks: 'Counting the free days instead of the distance. With k = 2 only one day can be left out.', catches: ['Counts k free days'] },
    { name: 'An early end', in: { days: [7, 3, -6, -6, -6], k: 2 }, breaks: 'Reading the answer at the last day. The best season ends on the second day.', catches: ['Reads the answer at the last day'] },
    { name: 'Every single day', in: { days: [2, -1, 3, -9, 4, 1], k: 1 }, breaks: 'A queue that is empty with k = 1. Here it is the largest sum of neighbours: 4 + 1.', catches: ['Comes back one day too early', 'Forgets how long she stayed away'] },
    { name: 'k longer than the season', in: { days: [3, -1, 2, -4], k: 10 }, breaks: 'Reaching in front of the list. She may pick what she likes, so 3 and 2.' },
    { name: 'Largest size, short breaks', size: 200000, make: (r, n) => ({ days: r.ints(n, -10000, 5000), k: 4 }), breaks: 'Small slips that need many days: seasons break off and begin anew thousands of times.', catches: ['Forgets how long she stayed away', 'Counts k free days', 'Drags old losses along'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Looking through 100,000 earlier days for each of the 200,000.', catches: ['look-back-k-days'] },
    { name: 'Largest size, gains only', size: 200000, make: (r, n) => ({ days: Array(n).fill(10000), k: n }), want: ({ days }) => days.length * 10000, breaks: 'A queue that keeps everything, or a walk back to the beginning for every day.', catches: ['look-back-k-days'] },
    { name: 'Largest size, one good day, then losses', size: 200000, make: (r, n) => ({ days: [10000, ...Array(n - 1).fill(-1)], k: n >> 1 }), want: () => 10000, breaks: 'A queue that grows to 100,000 entries: each day is a little worse than the one before.', catches: ['look-back-k-days', 'Reads the answer at the last day'] },
    { name: 'Largest size, losses only', size: 200000, make: (r, n) => ({ days: r.shuffle([-2, ...r.ints(n - 1, -10000, -3)]), k: 3 }), want: () => -2, breaks: 'An answer that begins at 0. The smallest loss is the best there is.', catches: ['Stays at home all season'] },
  ],
  random: (r, n = r.int(1, 10)) => (n > 12 ? { days: r.ints(n, -10000, 10000), k: n >> 1 } : { days: r.ints(n, -9, r.pick([1, 5, 9])), k: r.int(1, 4) }),
  worst: (n) => ({ days: Array.from({ length: n }, (_, i) => (i ? -1 - (i % 3) : 10000)), k: Math.max(1, n >> 1) }),
  approaches: [{ code: { js: `
function bestSeason(days, k) {
  const queue = [], best = [];
  let front = 0, answer = days[0];
  for (let i = 0; i < days.length; i++) {
    if (front < queue.length && queue[front] < i - k) front++;  //@ old
    const top = front < queue.length ? best[queue[front]] : 0;  //@ add
    best.push(top + days[i]);                                   //@ add
    if (best[i] > answer) answer = best[i];                     //@ add
    if (best[i] > 0) {
      while (queue.length > front && best[queue[queue.length - 1]] <= best[i]) {
        queue.pop();                                            //@ push
      }
      queue.push(i);                                            //@ store
    }
  }
  return answer;                                                //@ end
}
` } }],
}
