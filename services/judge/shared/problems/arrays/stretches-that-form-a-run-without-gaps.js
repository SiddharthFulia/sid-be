// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const inwards = (n) => range(0, n).map((i) => (i % 2 ? n - (i - 1) / 2 : i / 2 + 1))
export default {
  level: 'very hard',
  sections: ['stacks-and-queues', 'range-queries'],
  call: {
    name: 'goodPictures',
    takes: { shirts: { type: 'int[]', label: 'Shirt numbers', min: 1, max: 100000, least: 1, upTo: 100000, most: 8 } },
    gives: 'long',
    valid: ({ shirts }) => (new Set(shirts).size === shirts.length && shirts.every((x) => x <= shirts.length) ? undefined : `The ${shirts.length} children wear the numbers 1 to ${shirts.length}, and each number occurs once.`),
  },
  examples: [
    { in: { shirts: [4, 3, 5, 1, 2] }, out: 9, why: 'Five pictures show one child. Besides these she likes 4, 3 and 4, 3, 5 and 1, 2 and the whole row.' },
    { in: { shirts: [1, 2, 3] }, out: 6, why: 'The children stand in order, so nothing is ever missing. All six pictures are fine.' },
    { in: { shirts: [2, 4, 1, 3] }, out: 5, why: 'No two and no three neighbours fit. But the whole row has all the numbers from 1 to 4.' },
  ],
  time: 2000,
  hidden: [
    { name: 'One child', in: { shirts: [1] }, breaks: 'Code that compares a child with its neighbour first. Here nobody stands beside it, and the picture is fine.' },
    { name: 'The gap closes late', in: { shirts: [3, 5, 1, 4, 2] }, breaks: 'Giving up as soon as a number is missing. It can still come, here only with the last child.', catches: ['Stops at the first gap', 'Counts only numbers in order'] },
    { name: 'The middle comes last', in: { shirts: [1, 2, 4, 5, 3] }, breaks: 'Testing the sum. 1 + 2 + 4 + 5 is 4 times the average of 1 and 5, and yet the 3 is missing.', catches: ['Tests only the sum'] },
    { name: 'Backwards', in: { shirts: [5, 4, 3, 2, 1] }, breaks: 'Looking only for rising numbers. Every picture is fine here, and there are 15.' },
    { name: 'The ends fit, the middle does not', in: { shirts: [1, 5, 3, 2, 4] }, breaks: 'Comparing the first and the last child only. 1 and 3 are two places apart, but the 5 stands between them.', catches: ['Compares only the two ends'] },
    { name: 'The smallest left, the largest right', in: { shirts: [2, 1, 3, 4] }, breaks: 'Cutting the row in the middle and expecting both extremes on the same side.', catches: ['Expects both extremes in one half'] },
    { name: 'One new largest after the other', in: { shirts: [1, 3, 2, 5, 4, 6] }, breaks: 'Adding the new largest number without taking the old one away. The bars then rise too far and never come back to 0.', catches: ['Does not take the old largest away'] },
    { name: 'Largest size, in order', size: 100000, make: (r, n) => ({ shirts: range(1, n + 1) }), want: ({ shirts: { length: n } }) => (n * (n + 1)) / 2, breaks: 'Going through all pictures, and a count in 32 bits. She likes all 5 billion.', catches: ['every-picture', 'Counts in 32 bits'] },
    { name: 'Largest size, backwards', size: 100000, make: (r, n) => ({ shirts: range(1, n + 1).reverse() }), want: ({ shirts: { length: n } }) => (n * (n + 1)) / 2, breaks: 'The same with falling numbers: each child is a new smallest one for all beginnings before it.', catches: ['every-picture', 'Counts in 32 bits'] },
    { name: 'Largest size, two halves changed over', size: 100000, make: (r, n) => ({ shirts: [...range((n >> 1) + 1, n + 1), ...range(1, (n >> 1) + 1)] }), want({ shirts: { length: n } }) { const m = n / 2; return m * (m + 1) + 1 }, breaks: 'A cut in the middle that only looks at both halves. Across it there is one good picture, the whole row.', catches: ['every-picture', 'Counts in 32 bits'] },
    { name: 'Largest size, every two changed over', size: 100000, make: (r, n) => ({ shirts: range(0, n).map((i) => (i % 2 ? i : Math.min(i + 2, n))) }), want({ shirts: { length: n } }) { const m = n / 2; return (m * (m + 1)) / 2 + n }, breaks: 'Stopping at a gap. 2, 1, 4 lacks the 3, and with the next child it is there.', catches: ['every-picture', 'Does not take the old largest away'] },
    { name: 'Largest size, from both ends inwards', size: 100000, make: (r, n) => ({ shirts: inwards(n) }), want: ({ shirts: { length: n } }) => 2 * n - 1, breaks: 'Believing that few good pictures mean little work. Largest and smallest stand side by side, and the gaps close only with the last child.', catches: ['every-picture'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Going through all pictures. Hardly any is fine except the single children and the whole row.', catches: ['every-picture', 'Compares only the two ends'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ shirts: r.shuffle(range(1, n + 1)) }),
  worst: (n) => ({ shirts: inwards(n) }),
  approaches: [{ code: { js: `
function goodPictures(shirts) {
  const n = shirts.length;
  const least = new Int32Array(4 * n), often = new Int32Array(4 * n).fill(1);
  const extra = new Int32Array(4 * n);

  function build(v, a, b) {
    least[v] = a;
    if (a === b) return;
    const mid = (a + b) >> 1;
    build(2 * v, a, mid);
    build(2 * v + 1, mid + 1, b);
  }

  function lift(v, a, b, first, last, x) {
    if (first <= a && b <= last) {
      least[v] += x;
      extra[v] += x;
      return;
    }
    const mid = (a + b) >> 1;
    if (first <= mid) lift(2 * v, a, mid, first, last, x);
    if (last > mid) lift(2 * v + 1, mid + 1, b, first, last, x);
    const p = least[2 * v], q = least[2 * v + 1];
    least[v] = Math.min(p, q) + extra[v];
    often[v] = (p <= q ? often[2 * v] : 0) + (q <= p ? often[2 * v + 1] : 0);
  }

  build(1, 0, n - 1);                                                //@ begin
  const tops = [-1], lows = [-1];                                    //@ begin
  let found = 0;                                                     //@ begin
  for (let r = 0; r < n; r++) {
    while (tops.length > 1 && shirts[tops[tops.length - 1]] < shirts[r]) {
      const p = tops.pop();                                          //@ rise
      lift(1, 0, n - 1, tops[tops.length - 1] + 1, p, shirts[r] - shirts[p]);  //@ rise
    }
    while (lows.length > 1 && shirts[lows[lows.length - 1]] > shirts[r]) {
      const p = lows.pop();                                          //@ sink
      lift(1, 0, n - 1, lows[lows.length - 1] + 1, p, shirts[p] - shirts[r]);  //@ sink
    }
    tops.push(r);
    lows.push(r);
    found += often[1];                                               //@ count
  }
  return found;                                                      //@ end
}
` } }],
}
