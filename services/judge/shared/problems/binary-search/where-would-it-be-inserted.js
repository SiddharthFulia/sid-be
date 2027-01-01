// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['search-trees'],
  call: {
    name: 'placeFor',
    takes: {
      nums: { type: 'int[]', label: 'Heights in order', min: 0, max: 1000000, least: 0, upTo: 100000, most: 10 },
      target: { type: 'int', label: 'Height of the new book', min: 0, max: 1000000 },
    },
    gives: 'int',
    valid: ({ nums }) => nums.some((x, i) => i && x < nums[i - 1]) ? 'Heights in order: no book may be lower than the one before it.' : undefined,
  },
  examples: [
    { in: { nums: [120, 150, 180, 180, 180, 210, 240, 300], target: 180 }, out: 2, why: 'Three books of 180 mm are there. The new one goes in front of them, at place 2.' },
    { in: { nums: [140, 170, 205], target: 160 }, out: 1, why: 'It is higher than the first book and lower than the second.' },
    { in: { nums: [110, 130], target: 250 }, out: 2, why: 'Higher than all others, so it goes behind the last book. Place 2 does not exist yet.' },
  ],
  cases: [
    { name: 'Empty shelf', in: { nums: [], target: 200 } },
    { name: 'One book, just as high', in: { nums: [90], target: 90 } },
    { name: 'One book, lower', in: { nums: [90], target: 91 } },
    { name: 'Lower than all', in: { nums: [100, 120, 140, 160], target: 50 } },
    { name: 'All just as high', in: { nums: [75, 75, 75, 75, 75], target: 75 } },
    { name: 'Equal ones at the end', in: { nums: [10, 60, 60, 60, 60], target: 60 } },
    { name: 'Between two groups', in: { nums: [20, 20, 40, 40, 40, 40, 40], target: 30 } },
    { name: 'In front of the last one', in: { nums: [15, 25, 35, 45, 55, 65, 75], target: 70 } },
    { name: 'The largest height', in: { nums: [0, 999999, 1000000], target: 1000000 } },
    { name: 'Height 0', in: { nums: [5, 9], target: 0 } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(0, 10)) {
    const nums = r.ints(n, 0, n > 10 ? 1000000 : 9).sort((x, y) => x - y)
    return { nums, target: n && r.chance(0.5) ? r.pick(nums) : r.int(0, n > 10 ? 1000000 : 10) }
  },
  worst: (n) => ({ nums: range(0, n).map((i) => 2 * i), target: 2 * n - 1 }),
  approaches: [{ code: { js: `
function placeFor(nums, target) {
  let lo = 0, hi = nums.length;             //@ begin
  while (lo < hi) {
    const middle = (lo + hi) >> 1;
    if (nums[middle] < target) lo = middle + 1;   //@ right
    else hi = middle;                       //@ left
  }
  return lo;                                //@ done
}
` } }],
}
