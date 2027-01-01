// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['range-queries'],
  call: {
    name: 'mostRaces',
    takes: {
      lengths: { type: 'int[]', label: 'Lengths of the races', min: 1, max: 1000000, least: 1, upTo: 100000, most: 8 },
      step: { type: 'int', label: 'Largest step', min: 1, max: 1000000 },
    },
    gives: 'int',
  },
  examples: [
    { in: { lengths: [400, 600, 100, 500, 200, 300, 600, 800], step: 200 }, out: 4, why: 'Run 400, 500, 600 and 800. The row 100, 200, 300, 600, 800 would be longer, but from 300 to 600 is a step of 300.' },
    { in: { lengths: [1000, 2000, 3000], step: 1000 }, out: 3, why: 'A step of exactly 1,000 metres is still allowed.' },
    { in: { lengths: [300, 300, 900], step: 500 }, out: 1, why: 'The second 300 is not longer than the first one, and 900 is 600 metres more.' },
  ],
  hidden: [
    { name: 'A single race', in: { lengths: [5], step: 3 }, breaks: 'Code that only counts steps between two races. There is none here, but you still run one race.' },
    { name: 'Always the same length', in: { lengths: [3, 3, 3, 3], step: 2 }, breaks: 'Letting a race follow one of the same length. Each has to be longer than the last.', catches: ['Lets the length stay the same'] },
    { name: 'The longer end is needed', in: { lengths: [5, 2, 6], step: 2 }, breaks: 'Keeping only the shortest end for each number of races. 2 pushes out 5, but 6 can only follow after 5.', catches: ['Keeps only the shortest end'] },
    { name: 'A step that is too large', in: { lengths: [4, 7, 11, 16], step: 2 }, breaks: 'Forgetting the limit. All four rise, but no step is small enough.', catches: ['Forgets the limit'] },
    { name: 'Exactly the largest step', in: { lengths: [2, 5, 8, 11], step: 3 }, breaks: 'A range that is one too short. Each step is exactly 3, and that is allowed.', catches: ['Makes the range one too short'] },
    { name: 'The first that fits is the wrong one', in: { lengths: [3, 6, 4, 6], step: 3 }, breaks: 'Taking each race as soon as it fits. From 3 straight to 6 leaves out the 4, and 3, 4, 6 is longer.', catches: ['Takes every race that fits'] },
    { name: 'Shortest and longest race', in: { lengths: [1, 1000000, 999999, 1000000, 1, 2], step: 1 }, breaks: 'A table that has no room for length 1,000,000, or a range that reaches from 1 down to 0.', catches: ['Makes the range one too short'] },
    { name: 'A step larger than all lengths', in: { lengths: [2, 9, 4, 6], step: 1000000 }, breaks: 'Going below zero. 2 minus 1,000,000 is negative, and as a position in a table that does not exist.', catches: ['Takes every race that fits'] },
    { name: 'The last race is a short one', in: { lengths: [6, 8, 10, 1], step: 2 }, breaks: 'Writing into every node of a tree without comparing. The last race stands alone, and its 1 must not replace the 3 of the others.', catches: ['Writes over the nodes above'] },
    { name: 'Six thousand races', make: (r) => ({ lengths: r.ints(6000, 1, 30000), step: 200 }), breaks: 'Keeping only the shortest ends again. By chance this happens all the time, as one range covers just 200 of 30,000 lengths.', catches: ['Keeps only the shortest end'] },
    { name: 'Largest size, by chance', make: 'random', size: 100000, breaks: 'Going through the whole range for each race. Up to 50,000 lengths can lie in it.', catches: ['compare-all'] },
    { name: 'Largest size, a very large step', size: 100000, make: (r, n) => ({ lengths: r.ints(n, 1, 1000000), step: 900000 }), breaks: 'Going through all lengths in the range one by one. Here that is almost 500,000 for each race on average, close to 50 billion in all.', catches: ['compare-all'] },
    { name: 'Largest size, one metre more each time', make: () => ({ lengths: range(1, 100001), step: 1 }), want: () => 100000, breaks: 'Comparing each race with all earlier ones. That makes 5 billion pairs, although only one earlier race ever fits.', catches: ['compare-all'] },
    { name: 'Largest size, two rows mixed', make: () => ({ lengths: range(0, 50000).flatMap((i) => [500001 + i, 1 + i]), step: 3 }), want: () => 50000, breaks: 'Forgetting which row an end belongs to. The long races come first each time, and the short ones must not push them out.', catches: ['compare-all'] },
  ],
  random: (r, n = null) => (n ? { lengths: r.ints(n, 1, 1000000), step: r.int(1000, 50000) } : { lengths: r.ints(r.int(1, 8), 1, r.pick([4, 6, 8])), step: r.int(1, 3) }),
  worst: (n) => ({ lengths: range(0, n).map((i) => 1 + ((i * 7919) % n)), step: 50 }),
  approaches: [{ code: { js: `
function mostRaces(lengths, step) {
  const order = [...new Set(lengths)].sort((a, b) => a - b);  //@ begin
  let size = 1;
  while (size < order.length) size *= 2;
  const tree = new Array(2 * size).fill(0);            //@ begin

  function firstAtLeast(value) {
    let low = 0, high = order.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (order[mid] < value) low = mid + 1;
      else high = mid;
    }
    return low;
  }

  for (const length of lengths) {
    let node = size + firstAtLeast(length);
    let left = size + firstAtLeast(length - step), right = node;  //@ range
    let best = 0;
    while (left < right) {
      if (left % 2 === 1) best = Math.max(best, tree[left++]);    //@ ask
      if (right % 2 === 1) best = Math.max(best, tree[--right]);  //@ ask
      left >>= 1;
      right >>= 1;
    }
    best++;
    while (node > 0 && tree[node] < best) {
      tree[node] = best;                               //@ write
      node >>= 1;
    }
  }
  return tree[1];                                      //@ end
}
` } }],
}
