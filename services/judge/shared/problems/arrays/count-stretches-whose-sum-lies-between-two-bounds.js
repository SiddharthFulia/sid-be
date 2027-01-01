// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['sorting', 'range-queries'],
  call: {
    name: 'countPeriods',
    takes: {
      changes: { type: 'int[]', label: 'Change of each day', min: -1000000000, max: 1000000000, least: 1, upTo: 200000, most: 7 },
      low: { type: 'long', label: 'Least sum', min: -200000000000000, max: 200000000000000 },
      high: { type: 'long', label: 'Largest sum', min: -200000000000000, max: 200000000000000 },
    },
    gives: 'long',
    valid: ({ low, high }) => (low <= high ? undefined : 'The least sum must not be larger than the largest one.'),
  },
  examples: [
    { in: { changes: [3, -4, 5, 1, -2], low: 2, high: 4 }, out: 5, why: 'The 3 alone fits. So do 3 − 4 + 5 = 4, −4 + 5 + 1 = 2, 5 + 1 − 2 = 4, and all five days together, which bring 3.' },
    { in: { changes: [-3, -1, -2], low: -4, high: -3 }, out: 3, why: 'The first day alone brings −3, the first two together −4, and the last two −3.' },
    { in: { changes: [6, 0], low: 6, high: 6 }, out: 2, why: 'With equal bounds only one sum is right. The first day has it, and both days together have it too.' },
  ],
  hidden: [
    { name: 'One day, on both bounds', in: { changes: [5], low: 5, high: 5 }, breaks: 'Leaving out the total 0 before the first day. Without it no period can begin there.', catches: ['Forgets the total before the first day', 'Leaves out the upper bound'] },
    { name: 'Nothing ever moves', in: { changes: [0, 0, 0], low: 0, high: 0 }, breaks: 'Counting a total together with itself. That is a period without a day, and it has the sum 0.', catches: ['Counts periods without a day'] },
    { name: 'The right amount, the wrong way', in: { changes: [-5, 5, -5], low: 5, high: 5 }, breaks: 'Sorting all totals at once and counting pairs. Then a fall of 5 looks like a rise of 5.', catches: ['Sorts all totals and forgets their order'] },
    { name: 'It only goes down', in: { changes: [-1, -3, -2, -4], low: -6, high: -5 }, breaks: 'A window that lets days go on the left until the sum fits. With negative days that makes the sum larger.', catches: ['Slides a window'] },
    { name: 'Bounds on both sides of zero', in: { changes: [2, -2, 1, -1], low: -1, high: 1 }, breaks: 'The window again, and counting periods without a day: a sum of 0 is allowed here.', catches: ['Counts periods without a day', 'Slides a window'] },
    { name: 'Three large days', in: { changes: [1000000000, 1000000000, 1000000000], low: 3000000000, high: 3000000000 }, breaks: 'Keeping the totals in signed numbers of 32 bits. 3 billion do not fit and come out negative.', catches: ['Keeps the totals in 32 bits'] },
    { name: 'Largest size, up by the most each day', size: 200000, make: (r, n) => ({ changes: Array(n).fill(1000000000), low: n * 1000000000, high: n * 1000000000 }), want: () => 1, breaks: 'Looking at all 20 billion periods. Only the whole time together reaches this sum.', catches: ['every-period', 'Forgets the total before the first day', 'Keeps the totals in 32 bits'] },
    { name: 'Largest size, down by the most each day', size: 200000, make: (r, n) => ({ changes: Array(n).fill(-1000000000), low: -n * 1000000000, high: -n * 1000000000 }), want: () => 1, breaks: 'The same downwards: the totals come in backwards, so halves that are not merged into order give a wrong count.', catches: ['every-period', 'Never merges the halves', 'Slides a window'] },
    { name: 'Largest size, nothing moves', size: 200000, make: (r, n) => ({ changes: Array(n).fill(0), low: -1, high: 1 }), want: ({ changes: { length: n } }) => (n * (n + 1)) / 2, breaks: 'A counter with 32 bits. Each of the 20 billion periods counts, and all totals are equal.', catches: ['every-period', 'Counts periods without a day'] },
    { name: 'Largest size, up one day, down the next', size: 200000, make: (r, n) => ({ changes: range(0, n).map((i) => (i % 2 ? -7 : 7)), low: 0, high: 6 }), want: ({ changes: { length: n } }) => (n / 2) * (n / 2), breaks: 'Code that treats equal totals as one. There are only two different ones, 0 and 7, each about 100,000 times.', catches: ['every-period', 'Sorts all totals and forgets their order'] },
    { name: 'Largest size, by chance', size: 200000, make: (r, n) => ({ changes: r.ints(n, -1000000000, 1000000000), low: -20000000000, high: 50000000000 }), breaks: 'Everything that only goes wrong in a long and restless list, and looking at every period.', catches: ['every-period', 'Slides a window', 'Keeps the totals in 32 bits', 'Never merges the halves'] },
  ],
  random(r, n = r.int(1, 7)) {
    const far = n > 7 ? 1000000000 : 5, a = r.int(-far * 2, far * 2), b = r.int(-far * 2, far * 2)
    return { changes: r.ints(n, -far, far), low: Math.min(a, b), high: Math.max(a, b) }
  },
  worst: (n) => ({ changes: range(0, n).map((i) => (i * 7) % 11 - 5), low: -3, high: 3 }),
  approaches: [{ code: { js: `
function countPeriods(changes, low, high) {
  const n = changes.length;
  const sums = new Float64Array(n + 1), merged = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) sums[i + 1] = sums[i] + changes[i];  //@ totals

  function count(left, right) {
    if (right - left < 2) return 0;
    const mid = (left + right) >> 1;
    let found = count(left, mid) + count(mid, right);
    let a = mid, b = mid;
    for (let i = left; i < mid; i++) {
      while (a < right && sums[a] - sums[i] < low) a++;            //@ pair walka
      while (b < right && sums[b] - sums[i] <= high) b++;          //@ pair walkb
      found += b - a;                                              //@ pair
    }
    for (let k = left, i = left, j = mid; k < right; k++) {        //@ merge
      const fromLeft = j === right || (i < mid && sums[i] <= sums[j]);
      merged[k] = fromLeft ? sums[i++] : sums[j++];                //@ merge
    }
    sums.set(merged.subarray(left, right), left);                  //@ merge
    return found;
  }

  return count(0, n + 1);                                          //@ end
}
` } }],
}
