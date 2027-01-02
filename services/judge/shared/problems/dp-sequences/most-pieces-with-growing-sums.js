// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['arrays', 'binary-search'],
  call: {
    name: 'mostDays',
    takes: { stretches: { type: 'int[]', label: 'Distances from hut to hut', min: 1, max: 1000000, least: 1, upTo: 200000, most: 8 } },
    gives: 'int',
  },
  examples: [
    { in: { stretches: [4, 2, 6, 1, 4, 1, 8] }, out: 4, why: 'Walk 4 + 2, then 6, then 1 + 4 + 1, then 8. Whoever stops after the first 4 has to walk 2 + 6 next, and then only three days are possible.' },
    { in: { stretches: [5, 5, 5] }, out: 3, why: 'Three days of the same length. None is shorter than the one before.' },
    { in: { stretches: [9, 1, 2, 1] }, out: 1, why: 'After a day of 9 only 4 would be left, and that is too short. So everything is walked in one day.' },
  ],
  hidden: [
    { name: 'A single stretch', in: { stretches: [7] }, breaks: 'Code that always looks for a night on the way. There is no hut in between.' },
    { name: 'All the same', in: { stretches: [3, 3, 3, 3] }, breaks: 'Asking for a longer day each time. Days of the same length are allowed, so four days are possible.', catches: ['Wants each day to be longer'] },
    { name: 'Shorter and shorter', in: { stretches: [5, 4, 3, 2, 1] }, breaks: 'Leaving the rest over. After 5 and 4 + 3 only 2 + 1 is left, which is too short and has to go somewhere.' },
    { name: 'Stopping too early', in: { stretches: [5, 1, 7, 7] }, breaks: 'Stopping as soon as it is allowed. After 5 the next day is 1 + 7 = 8, and the last 7 no longer suffices. 5 + 1, 7 and 7 takes three days.', catches: ['Stops as early as possible'] },
    { name: 'A short stretch in between', in: { stretches: [4, 1, 4] }, breaks: 'Working from the end and joining what does not fit to the day after it. Then 4 and 1 + 4 end up in one day, but they are two good days.', catches: ['Joins days from the end'] },
    { name: 'Out of order', in: { stretches: [6, 5, 2, 8] }, breaks: 'A binary search over all huts. The third hut may be used from a total of 20 on, the second already had to wait for 22, so the numbers are not sorted.', catches: ['Searches an unsorted list'] },
    { name: 'A long stretch at the front', in: { stretches: [20, 1, 2, 3, 4, 5, 6] }, breaks: 'Starting over with the short stretches. After 20 every later day has to be at least as long, and together the others make 21.', catches: ['Joins days from the end'] },
    { name: 'Two hundred stretches', make: (r) => ({ stretches: r.ints(200, 1, 50) }), breaks: 'Small mistakes that only add up on a longer trail, such as one day too few for each bad night.', catches: ['Stops as early as possible', 'Joins days from the end'] },
    { name: 'Six thousand stretches', make: (r) => ({ stretches: r.ints(6000, 1, 1000000) }), breaks: 'A total in 32 bits. The trail is about 3 billion long, and an `int` ends at 2,147,483,647.', catches: ['every-last-day', 'Adds up in 32 bits'] },
    { name: 'Largest size, by chance', make: 'random', size: 200000, breaks: 'A table for each pair of huts. It would have 20 billion entries.', catches: ['every-last-day'], near: ['go-back: python'] },
    { name: 'Largest size, one long stretch first', make: 'worst', size: 200000, want: () => 1, breaks: 'Going back hut by hut. None of the 199,999 short stretches ever opens a new day, so the way back always leads to the beginning.', catches: ['every-last-day', 'go-back'] },
    { name: 'Largest size, all ones', make: () => ({ stretches: range(0, 200000).fill(1) }), want: () => 200000, breaks: 'Taking huts out of the queue from the front by copying the rest. Here 200,000 huts go in and out.', catches: ['every-last-day'] },
    { name: 'The longest trail of all', make: () => ({ stretches: range(0, 200000).fill(1000000) }), want: () => 200000, breaks: 'Sums in 32 bits, even without a sign. The trail is 200 billion long.', catches: ['every-last-day'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ stretches: r.ints(n, 1, n > 8 ? 1000000 : r.pick([3, 6, 9])) }),
  worst: (n) => ({ stretches: [Math.min(1000000, 10 * n), ...range(1, n).fill(1)] }),
  approaches: [{ code: { js: `
function mostDays(stretches) {
  const total = [0], ready = [0], days = [0];
  const queue = [0];                                   //@ begin
  let head = 0;
  for (let end = 1; end <= stretches.length; end++) {
    total.push(total[end - 1] + stretches[end - 1]);
    while (head + 1 < queue.length && ready[queue[head + 1]] <= total[end]) {
      head++;                                          //@ front
    }
    const cut = queue[head];                           //@ choose
    ready.push(total[end] + total[end] - total[cut]);  //@ write
    days.push(days[cut] + 1);                          //@ write
    while (ready[queue[queue.length - 1]] >= ready[end]) {
      queue.pop();                                     //@ back
    }
    queue.push(end);                                   //@ join
  }
  return days[stretches.length];                       //@ end
}
` } }],
}
