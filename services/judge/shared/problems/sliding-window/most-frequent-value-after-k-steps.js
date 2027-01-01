// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'mostEqual',
    takes: {
      towers: { type: 'int[]', label: 'Heights', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 9 },
      k: { type: 'int', label: 'Loose bricks k', min: 0, max: 1000000000 },
    },
    gives: 'int',
  },
  examples: [
    { in: { towers: [6, 3, 9, 4, 1, 9, 4], k: 5 }, out: 4, why: 'Raise the 1 by three and the 3 by one. With the two 4s that makes four towers of height 4, for 4 bricks. For five equal towers, 5 bricks are never enough.' },
    { in: { towers: [2, 8, 5], k: 4 }, out: 2, why: 'Three bricks raise the 2 to 5, or the 5 to 8. All three towers at height 8 would take 6 + 3 = 9.' },
    { in: { towers: [7, 7, 2, 7], k: 0 }, out: 3, why: 'Without a loose brick only the towers count that are equal already.' },
  ],
  cases: [
    { name: 'One tower', in: { towers: [5], k: 3 } },
    { name: 'All equal already', in: { towers: [6, 6, 6, 6], k: 2 } },
    { name: 'Enough for all', in: { towers: [4, 1, 3, 2], k: 6 } },
    { name: 'One brick short of all', in: { towers: [4, 1, 3, 2], k: 5 } },
    { name: 'No brick, all different', in: { towers: [3, 1, 2], k: 0 } },
    { name: 'The low ones win', in: { towers: [1, 2, 2, 3, 9, 9], k: 3 } },
    { name: 'The tall ones win', in: { towers: [1, 9, 5, 9, 8, 9], k: 5 } },
    { name: 'Many bricks, one far too tall', in: { towers: [1, 1, 1, 1, 1, 1000000000], k: 1000000000 } },
    { name: 'One, two and three digits', in: { towers: [10, 9, 100, 11], k: 3 } },
    { name: 'Just enough for one', in: { towers: [1000000000, 1], k: 999999999 } },
  ],
  large: [1000, 20000, 100000],
  random: (r, n = r.int(1, 9)) => (n > 10 ? { towers: r.ints(n, 1, 1000000000), k: 1000000000 } : { towers: r.ints(n, 1, r.pick([5, 9, 20])), k: r.int(0, 12) }),
  worst: (n) => ({ towers: Array.from({ length: n }, (_, i) => 1 + (i % 10000)), k: 4000 * n }),
  approaches: [{ code: { js: `
function mostEqual(towers, k) {
  const heights = [...towers].sort((a, b) => a - b);       //@ sort
  let left = 0, cost = 0, best = 1;
  for (let right = 1; right < heights.length; right++) {
    const step = heights[right] - heights[right - 1];
    cost += step * (right - left);                         //@ grow
    while (cost > k) {
      cost -= heights[right] - heights[left];              //@ shrink
      left++;
    }
    best = Math.max(best, right - left + 1);               //@ best
  }
  return best;                                             //@ end
}
` } }],
}
