// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'findNumber',
    takes: {
      nums: { type: 'int[]', label: 'Numbers, rising', min: -1000000, max: 1000000, least: 0, upTo: 100000, most: 12 },
      target: { type: 'int', label: 'Number to find', min: -1000000, max: 1000000 },
    },
    gives: 'int',
    valid({ nums }) {
      const i = nums.findIndex((x, j) => j && x <= nums[j - 1])
      return i < 0 ? undefined : `Numbers: they have to rise, but ${nums[i]} comes after ${nums[i - 1]}.`
    },
  },
  examples: [
    { in: { nums: [3, 8, 11, 15, 22, 24, 31, 40, 57], target: 24 }, out: 5, why: 'Counted from 0, the number 24 stands at place 5.' },
    { in: { nums: [2, 5, 9, 14], target: 10 }, out: -1, why: '10 would belong between 9 and 14, but it is not there.' },
    { in: { nums: [4, 6, 7], target: 4 }, out: 0, why: 'The first place has the number 0.' },
  ],
  cases: [
    { name: 'Empty list', in: { nums: [], target: 5 } },
    { name: 'One number, the right one', in: { nums: [5], target: 5 } },
    { name: 'One number, a wrong one', in: { nums: [5], target: 6 } },
    { name: 'The last number', in: { nums: [1, 4, 6, 9, 12, 20], target: 20 } },
    { name: 'Smaller than all', in: { nums: [4, 7, 9], target: 1 } },
    { name: 'Larger than all', in: { nums: [4, 7, 9, 10], target: 12 } },
    { name: 'Smallest and largest values', in: { nums: [-1000000, 0, 1000000], target: 1000000 } },
    { name: 'Smaller than all, the smallest number', in: { nums: [-999999, 0, 5], target: -1000000 } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(0, 11)) {
    let x = r.int(-9, 5)
    const nums = r.list(n, () => (x += r.int(1, n > 11 ? 10 : 4)))
    return { nums, target: n && r.chance(0.65) ? r.pick(nums) : r.int(-10, 30) }
  },
  worst: (n) => ({ nums: Array.from({ length: n }, (_, i) => 2 * i), target: 2 * n - 2 }),
  approaches: [{ code: { js: `
function findNumber(nums, target) {
  let lo = 0, hi = nums.length - 1;         //@ begin
  while (lo <= hi) {
    const middle = Math.floor((lo + hi) / 2);   //@ middle
    if (nums[middle] === target) return middle;   //@ found
    if (nums[middle] < target) lo = middle + 1;   //@ small
    else hi = middle - 1;                   //@ large
  }
  return -1;                                //@ none
}
` } }],
}
