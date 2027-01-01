// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'mostNights',
    takes: { heights: { type: 'int[]', label: 'Heights of the huts', min: 0, max: 1000000, least: 1, upTo: 20000, most: 8 } },
    gives: 'int',
  },
  examples: [
    { in: { heights: [3, 9, 4, 5, 8, 6, 1, 2] }, out: 6, why: '3, 4, 5, 8 on the way up, then 6 and 1. With the highest hut, the 9, no tour has more than 5 nights.' },
    { in: { heights: [7, 5, 5, 2] }, out: 3, why: '7, 5, 2 only goes down, and that is allowed. The second 5 is no lower than the first.' },
    { in: { heights: [6, 2, 7, 3] }, out: 3, why: '2, 7, 3 or 6, 7, 3. All four huts would go down, up and down again.' },
  ],
  cases: [
    { name: 'One hut', in: { heights: [4] } },
    { name: 'All at the same height', in: { heights: [5, 5, 5, 5] } },
    { name: 'Only up', in: { heights: [1, 3, 4, 8, 9] } },
    { name: 'Only down', in: { heights: [9, 6, 5, 1] } },
    { name: 'A valley', in: { heights: [8, 5, 2, 4, 7, 9] } },
    { name: 'Two tops of the same height', in: { heights: [2, 7, 7, 3] } },
    { name: 'The same height twice on both sides', in: { heights: [2, 4, 4, 6, 3, 3, 1] } },
    { name: 'The highest hut comes first', in: { heights: [9, 2, 4, 6, 3] } },
    { name: 'The long fall comes before the long rise', in: { heights: [9, 7, 5, 3, 1, 2, 4, 6] } },
    { name: 'Lowest and highest', in: { heights: [0, 1000000, 0, 1000000] } },
  ],
  large: [1000, 20000],
  random: (r, n = null) => (n ? { heights: r.ints(n, 0, 1000000) } : { heights: r.ints(r.int(1, 8), 0, r.pick([4, 9, 20])) }),
  worst: (n) => ({ heights: range(0, n).map((i) => (2 * i < n ? 2 * i : 2 * (n - i) - 1)) }),
  approaches: [{ code: { js: `
function rises(heights) {
  const ends = [], nights = [];
  for (const h of heights) {
    let p = 0, end = ends.length;
    while (p < end) {
      const middle = (p + end) >> 1;
      if (ends[middle] < h) p = middle + 1;  //@ find
      else end = middle;
    }
    ends[p] = h;                             //@ put new over
    nights.push(p + 1);                      //@ write
  }
  return nights;
}

function mostNights(heights) {
  const up = rises(heights);                 //@ up
  const down = rises([...heights].reverse()).reverse();   //@ down
  return up.reduce((best, u, i) => Math.max(best, u + down[i] - 1), 0);   //@ end
}
` } }],
}
