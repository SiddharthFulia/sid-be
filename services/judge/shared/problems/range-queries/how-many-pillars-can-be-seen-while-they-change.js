// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const most = (n) => Math.max(1, Math.floor(n * 0.4))
export default {
  level: 'very hard',
  sections: ['offline-methods', 'arrays'],
  call: {
    name: 'visiblePillars',
    takes: {
      heights: { type: 'int[]', label: 'Height of each pillar', min: 1, max: 1000000000, least: 1, upTo: 200000, most: 8 },
      changes: { type: 'int[][]', label: 'Changes (pillar, new height)', min: 0, max: 1000000000, least: 1, upTo: 80000, most: 5 },
    },
    gives: 'int[]',
    valid({ heights, changes }) {
      for (const change of changes) {
        if (change.length !== 2) return 'A change has two numbers, the pillar and its new height.'
        if (change[0] >= heights.length) return `The pillars go from 0 to ${heights.length - 1}.`
        if (change[1] < 1) return 'A pillar is at least 1 high.'
      }
      return undefined
    },
  },
  time: 2000,
  examples: [
    { in: { heights: [3, 5, 4, 5, 2, 6, 6, 9], changes: [[1, 2], [4, 7], [0, 6]] }, out: [5, 5, 3], why: 'After the first change the row is 3 2 4 5 2 6 6 9, and 3, 4, 5, 6 and 9 are seen. The second 6 is hidden by the first. Then 3, 4, 5, 7 and 9 are seen, and at last only 6, 7 and 9.' },
    { in: { heights: [2, 2, 2], changes: [[2, 3], [0, 4], [0, 1]] }, out: [2, 1, 3], why: 'A high first pillar hides all others. When it becomes 1, the row is 1 2 3 and everything is seen again.' },
    { in: { heights: [8], changes: [[0, 1]] }, out: [1], why: 'Nothing stands before the only pillar.' },
  ],
  hidden: [
    { name: 'One pillar', in: { heights: [1000000000], changes: [[0, 1], [0, 1000000000]] }, breaks: 'A tree that needs two halves. Here the root is the only pillar, and it is always seen.' },
    { name: 'All of one height', in: { heights: [5, 5, 5, 5, 5], changes: [[3, 5], [4, 6], [4, 5]] }, breaks: 'Counting a pillar that is only as high as an earlier one. Only the first 5 is seen here, and once the 6.', catches: ['Counts equal heights as seen'] },
    { name: 'Small steps behind a high one', in: { heights: [9, 1, 2, 3, 4], changes: [[1, 2], [0, 3]] }, breaks: 'Comparing a pillar only with the one before it. All these small steps are hidden by the 9.', catches: ['Compares only with the pillar before'] },
    { name: 'The first one hides all, then none', in: { heights: [1, 2, 3, 4, 5, 6], changes: [[0, 7], [0, 1]] }, breaks: 'Code that only mends the count around the changed pillar. This change touches one pillar and hides five.' },
    { name: 'Low ones in a half that is higher', in: { heights: [5, 1, 2, 8], changes: [[1, 3]] }, breaks: 'Taking the count of the right half as it is because its highest pillar is seen. The 2 stays hidden behind the 5.', catches: ['Takes the whole right half if it is higher'] },
    { name: 'A part that looks different alone', in: { heights: [1, 2, 1, 1, 3, 9, 4, 5], changes: [[2, 2]] }, breaks: 'Adding what the last two pillars show when seen alone. Behind the 9 none of them is seen.', catches: ['Adds the right child as it stands alone'] },
    { name: 'Going left and forgetting the right', in: { heights: [2, 1, 1, 1, 3, 4, 8, 9], changes: [[1, 2]] }, breaks: 'Going down to the first pillar above the line and losing what stands behind: 4, 8 and 9 are seen as well.', catches: ['Forgets what stands behind'] },
    { name: 'Two changes that build on each other', in: { heights: [1, 2, 3], changes: [[0, 5], [2, 4]] }, breaks: 'Starting from the first heights for each change. Pillar 0 is still 5 high when pillar 2 becomes 4.', catches: ['Forgets the earlier changes'] },
    { name: 'Three thousand pillars, by chance', size: 3000, make: (r, n) => ({ heights: range(0, n).map((i) => i + r.int(1, 60)), changes: r.list(n >> 1, () => { const i = r.int(0, n - 1); return [i, i + r.int(1, 90)] }) }), breaks: 'Any slip in the walk. The row rises slowly with many small dips, so hundreds of pillars are seen.', catches: ['Adds the right child as it stands alone', 'Counts equal heights as seen', 'Forgets what stands behind'] },
    { name: 'Largest size, all seen all the time', size: 200000, make: (r, n) => ({ heights: range(0, n).map((i) => 5000 * i + 1), changes: r.list(most(n), () => { const i = r.int(0, n - 1); return [i, 5000 * i + r.int(1, 5000)] }) }), want: ({ heights, changes }) => changes.map(() => heights.length), breaks: 'Walking along the row after each change. And a tree that visits all pillars that are seen: here it is always all 200,000.', catches: ['walk-each-time'] },
    { name: 'Largest size, only pillar 0 changes', size: 200000, make: (r, n) => ({ heights: range(1, n + 1), changes: r.list(most(n), (i) => [0, i % 2 ? 1 : r.int(1, n)]) }), want: ({ heights, changes }) => changes.map(([, h]) => 1 + heights.length - Math.max(h, 1)), breaks: 'Touching each pillar that appears or disappears. One change can concern nearly all of them.', catches: ['walk-each-time'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Walking along all 200,000 pillars for each of the 80,000 changes.', catches: ['walk-each-time'] },
  ],
  random: (r, n = 0) => {
    const size = n || r.int(1, 8), top = n ? 1000000000 : r.pick([5, 9])
    return { heights: r.ints(size, 1, top), changes: r.list(n ? most(n) : r.int(1, 5), () => [r.int(0, size - 1), r.int(1, top)]) }
  },
  worst: (n) => ({ heights: range(0, n).map((i) => 10 * i + 1), changes: range(0, n).map((i) => [(i * 7) % n, 10 * ((i * 7) % n) + 5]) }),
  approaches: [{ code: { js: `
function visiblePillars(heights, changes) {
  let size = 1;
  while (size < heights.length) size *= 2;
  const high = new Array(2 * size).fill(0), seen = new Array(2 * size).fill(1);
  heights.forEach((h, i) => { high[size + i] = h; });

  const join = (i) => {
    const line = high[2 * i];                             //@ line
    let part = 2 * i + 1, more = 0;                       //@ line
    if (high[part] > line) {                              //@ line
      while (part < size) {
        const left = 2 * part;
        if (high[left] > line) {
          more += seen[part] - seen[left];                //@ known
          part = left;                                    //@ known
        } else {
          part = left + 1;                                //@ skip
        }
      }
      more++;                                             //@ first
    }
    seen[i] = seen[2 * i] + more;                         //@ join
    high[i] = Math.max(line, high[2 * i + 1]);            //@ join
  };

  for (let i = size - 1; i > 0; i--) join(i);             //@ build
  return changes.map(([place, height]) => {
    let i = size + place;                                 //@ set
    high[i] = height;                                     //@ set
    while (i > 1) {
      i >>= 1;
      join(i);
    }
    return seen[1];                                       //@ note
  });
}
` } }],
}
