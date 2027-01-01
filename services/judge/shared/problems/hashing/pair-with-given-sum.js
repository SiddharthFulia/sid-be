// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: b - a }, (_, i) => a + i)
const a = (x) => `${/^(8|1[18]$|1[18]\d{3}$)/.test(x) ? 'an' : 'a'} ${x}`
export default {
  level: 'easy',
  call: {
    name: 'findPair',
    takes: {
      nums: { type: 'int[]', label: 'Numbers', min: -1000000, max: 1000000, least: 2, upTo: 100000, most: 10 },
      target: { type: 'int', label: 'Target', min: -1000000, max: 1000000 },
    },
    gives: 'int[]',
  },
  examples: [
    { in: { nums: [12, 5, 9, 21, 3, 16], target: 25 }, out: [2, 5], why: 'The numbers at places 2 and 5 are 9 and 16, and 9 + 16 = 25.' },
    { in: { nums: [6, 4, 6], target: 12 }, out: [0, 2], why: 'The same number may be used twice when it stands in two places. One 6 alone may not be counted twice.' },
    { in: { nums: [2, 8, 15], target: 11 }, out: [], why: 'The three possible sums are 10, 17 and 23. None of them is 11.' },
  ],
  cases: [
    { name: 'Two numbers', in: { nums: [4, 7], target: 11 } },
    { name: 'The same number twice', in: { nums: [7, 3, 7], target: 14 } },
    { name: 'Half of the target, once', in: { nums: [7, 1, 2], target: 14 } },
    { name: 'Negative numbers', in: { nums: [-999999, 3, 5, -1], target: -1000000 } },
    { name: 'Largest values', in: { nums: [1000000, 5, -1000000, 999999], target: 0 } },
    { name: 'Largest target', in: { nums: [1, 999999, 2], target: 1000000 } },
  ],
  large: [1000, 100000],
  same: (got, want, { nums, target }) => (want.length ? got.length === 2 && got[0] !== got[1] && nums[got[0]] + nums[got[1]] === target : got.length === 0),
  random(r, n = r.int(2, 10)) {
    const far = Math.min(1000000, Math.max(30, 4 * n)), nums = r.ints(n, -far, far)
    return { nums, target: r.chance(0.6) ? nums[0] + nums[n - 1] : r.chance(0.5) ? 2 * r.pick(nums) : r.int(-40, 60) }
  },
  worst: (n) => ({ nums: range(0, n), target: -1 }),
  approaches: [{ code: { js: `
function findPair(nums, target) {
  const order = nums.map((_, i) => i).sort((a, b) => nums[a] - nums[b]);  //@ sort
  let lo = 0, hi = nums.length - 1;
  while (lo < hi) {
    const sum = nums[order[lo]] + nums[order[hi]];
    if (sum === target) return [order[lo], order[hi]];                    //@ found
    if (sum < target) lo++;                                               //@ small
    else hi--;                                                            //@ large
  }
  return [];                                                              //@ none
}
` } }],
}
