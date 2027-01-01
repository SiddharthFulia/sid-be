// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['arrays', 'stacks-and-queues'],
  call: {
    name: 'rainBetween',
    takes: { heights: { type: 'int[]', label: 'Heights', min: 0, max: 10000, least: 0, upTo: 100000, most: 10 } },
    gives: 'int',
  },
  examples: [
    { in: { heights: [4, 1, 3, 0, 2, 5, 1, 2] }, out: 11, why: 'The dip between 4 and 5 fills up to height 4 and holds 3 + 1 + 4 + 2 = 10. The dip between 5 and 2 fills up to 2 and holds 1 more.' },
    { in: { heights: [1, 2, 4, 7] }, out: 0, why: 'On a staircase every drop runs down to the left.' },
    { in: { heights: [5, 0, 0, 3] }, out: 6, why: 'Two empty places, each filled up to the lower rim of height 3.' },
  ],
  cases: [
    { name: 'No bars', in: { heights: [] } },
    { name: 'One bar', in: { heights: [3] } },
    { name: 'Two bars hold nothing', in: { heights: [6, 6] } },
    { name: 'A dip inside a dip', in: { heights: [6, 3, 4, 1, 4, 3, 6] } },
    { name: 'A peak in the middle', in: { heights: [2, 0, 9, 0, 3] } },
    { name: 'A flat floor', in: { heights: [4, 2, 2, 2, 3] } },
    { name: 'Down the stairs', in: { heights: [8, 6, 3, 1] } },
    { name: 'As much as possible', in: { heights: [10000, 0, 0, 10000] } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(0, 10)) => ({ heights: r.ints(n, 0, n > 10 ? 10000 : r.pick([3, 6, 9])) }),
  worst: (n) => ({ heights: Array.from({ length: n }, (_, i) => Math.abs(n - 1 - 2 * i) % 10001) }),
  approaches: [{ code: { js: `
function rainBetween(heights) {
  let lo = 0, hi = heights.length - 1;         //@ start
  let left = 0, right = 0, total = 0;          //@ start
  while (lo <= hi) {
    if (left <= right) {
      left = Math.max(left, heights[lo]);      //@ left
      total += left - heights[lo];             //@ left
      lo++;                                    //@ left
    } else {
      right = Math.max(right, heights[hi]);    //@ right
      total += right - heights[hi];            //@ right
      hi--;                                    //@ right
    }
  }
  return total;                                //@ end
}
` } }],
}
