// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['binary-search', 'range-queries'],
  call: {
    name: 'longestRow',
    takes: {
      sizes: { type: 'int[]', label: 'Heights of the pictures', min: 1, max: 1000000000, least: 2, upTo: 100000, most: 9 },
      k: { type: 'int', label: 'Pictures that come off', min: 1, max: 99999 },
    },
    gives: 'int',
    valid: ({ sizes, k }) => (k < sizes.length ? undefined : 'At least one picture has to stay, so k must be smaller than the number of pictures.'),
  },
  examples: [
    { in: { sizes: [5, 8, 1, 13, 12, 3, 9, 9, 12], k: 3 }, out: 4, why: 'Take off 1, 13 and 12. What stays is 5, 8, 3, 9, 9, 12, and 5, 8, 9, 12 can be picked. The whole wall would allow no more than these 4 either.' },
    { in: { sizes: [12, 5, 3, 9, 6, 11, 14], k: 4 }, out: 3, why: 'Only three pictures stay. With the door at the left end these are 6, 11 and 14, and all of them can be picked.' },
    { in: { sizes: [7, 3], k: 1 }, out: 1, why: 'One picture stays, and one picture alone is a row.' },
  ],
  hidden: [
    { name: 'The door at the right end', in: { sizes: [5, 6, 9, 2], k: 2 }, breaks: 'Expecting a pick on the right of the door in any case. Here 5 and 6 stay, and the door takes the end.', catches: ['Forgets the door at the right end'] },
    { name: 'The door at the left end', in: { sizes: [8, 9, 1, 2, 3], k: 2 }, breaks: 'Expecting a pick on the left of the door. The best row begins right behind it.' },
    { name: 'The door in the middle', in: { sizes: [3, 4, 4, 6], k: 1 }, breaks: 'Trying the two ends only. Without the first or the last picture 2 can be picked, without one of the 4s it is 3.', catches: ['Tries only the two ends'] },
    { name: 'Both sides do not fit together', in: { sizes: [5, 2, 1, 3], k: 1 }, breaks: 'Adding up the best of both sides. 5 on the left and 1, 3 on the right make no row of 3, because 1 is not larger than 5.', catches: ['Adds up both sides unseen'] },
    { name: 'Not the two next to the door', in: { sizes: [3, 7, 2, 1, 12], k: 1 }, breaks: 'Joining a row only if it ends and begins right beside the door. After 3 and 7 come the 2, the 1 and only then the 12.', catches: ['Joins only right beside the door'] },
    { name: 'One picture stays', in: { sizes: [3, 1, 8], k: 2 }, breaks: 'A gap that is one too small. 3 and 8 have just one picture between them, and the door needs two.', catches: ['Leaves one place too few'] },
    { name: 'The same height twice', in: { sizes: [4, 4, 9, 7], k: 1 }, breaks: 'Picking equal heights one after the other. Each has to be larger than the one before, so 2 is all there is.', catches: ['Picks equal heights'] },
    { name: 'The longest row is the wrong one', in: { sizes: [2, 7, 4, 2, 5, 9, 4], k: 5 }, breaks: 'Looking for the longest row first and putting the door where it loses least. Of 2, 4, 5, 9 only one is left then, but 2 and 7 can both stay.', catches: ['Starts from the longest row of the whole wall'] },
    { name: 'Fourteen pictures', make: (r) => ({ sizes: r.ints(14, 1, 12), k: 3 }), breaks: 'Small mistakes at the edge of the door, with many equal heights around it.', catches: ['Adds up both sides unseen'] },
    { name: 'A thousand pictures', make: (r) => ({ sizes: r.ints(1000, 1, 1000000000), k: 250 }), breaks: 'Doors that are tried at some places only. Here 751 places are possible.', catches: ['Adds up both sides unseen'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => ({ sizes: r.ints(n, 1, 1000000000), k: n >> 2 }), breaks: 'Comparing all pairs of pictures, or a new search for each door. Both need billions of steps.', catches: ['cut-everywhere', 'all-pairs', 'Adds up both sides unseen'] },
    { name: 'Largest size, always rising', size: 100000, make: (r, n) => ({ sizes: range(0, n).map((i) => 10000 * (i + 1)), k: Math.max(1, n >> 10) }), want: ({ sizes, k }) => sizes.length - k, breaks: 'Time that depends on how long the rows are. Here nearly all pictures can be picked.', catches: ['cut-everywhere', 'all-pairs', 'Leaves one place too few'] },
    { name: 'Largest size, all good ones on the left', size: 100000, make: (r, n) => ({ sizes: range(0, n).map((i) => (i < n - (n >> 2) ? 3 * i + 5 : 1)), k: n >> 2 }), want: ({ sizes, k }) => sizes.length - k, breaks: 'Forgetting that the door can go to the very right. Only there it costs nothing, because the last quarter is all ones.', catches: ['cut-everywhere', 'all-pairs', 'Forgets the door at the right end'] },
    { name: 'Largest size, one wave', size: 100000, make: (r, n) => ({ sizes: range(0, n).map((i) => (i < n >> 1 ? 2 * i + 2 : 2 * (i - (n >> 1)) + 1)), k: 1 }), want: ({ sizes }) => (sizes.length >> 1) + (sizes.length % 2), breaks: 'Searching through the list of the front part step by step. It gets 50,000 entries long here, and it has to be asked each time.', catches: ['cut-everywhere', 'all-pairs', 'Adds up both sides unseen'] },
  ],
  random: (r, n = null) => {
    const size = n ?? r.int(2, 9)
    return { sizes: r.ints(size, 1, n ? 1000000000 : 9), k: n ? n >> 2 : r.int(1, Math.min(3, size - 1)) }
  },
  worst: (n) => ({ sizes: range(0, n).map((i) => ((i * 7919) % 10007) + 1), k: n >> 2 }),
  approaches: [{ code: { js: `
function firstNotBelow(ends, size) {
  let from = 0, to = ends.length;
  while (from < to) {
    const middle = (from + to) >> 1;
    if (ends[middle] < size) from = middle + 1;
    else to = middle;
  }
  return from;
}

function longestRow(sizes, k) {
  const n = sizes.length, back = new Array(n);
  let ends = [];
  for (let i = n - 1; i >= 0; i--) {
    const at = firstNotBelow(ends, -sizes[i]);
    ends[at] = -sizes[i];
    back[i] = at + 1;                                  //@ back
  }
  ends = [];
  let best = 0;
  for (let right = k; right < n; right++) {
    if (right > k) {
      const size = sizes[right - k - 1];               //@ free
      ends[firstNotBelow(ends, size)] = size;          //@ free
    }
    const left = firstNotBelow(ends, sizes[right]);    //@ ask
    best = Math.max(best, left + back[right]);         //@ join
  }
  const size = sizes[n - 1 - k];                       //@ last
  ends[firstNotBelow(ends, size)] = size;              //@ last
  return Math.max(best, ends.length);                  //@ end
}
` } }],
}
