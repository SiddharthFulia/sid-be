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
  hidden: [
    { name: 'Empty list', in: { nums: [], target: 5 }, breaks: 'Code that returns the place where a missing number would go.', catches: ['Returns the place where a missing number would go'] },
    { name: 'One number, the right one', in: { nums: [5], target: 5 }, breaks: 'Code that stops when one place is left, without looking at it.', catches: ['Stops when one place is left, without looking at it'] },
    { name: 'One number, a wrong one', in: { nums: [5], target: 6 }, breaks: 'Code that keeps the middle in the range and never ends.', catches: ['Returns the place where a missing number would go', 'Keeps the middle in the range and never ends'] },
    { name: 'The last number', in: { nums: [1, 4, 6, 9, 12, 20], target: 20 }, breaks: 'Code that returns the place inside the half that was cut out.', catches: ['Stops when one place is left, without looking at it', 'Returns the place inside the half that was cut out', 'Keeps the middle in the range and never ends'] },
    { name: 'Smaller than all', in: { nums: [4, 7, 9], target: 1 }, breaks: 'Code that returns the place where a missing number would go, or that keeps the middle in the range and never ends.', catches: ['Returns the place where a missing number would go'] },
    { name: 'Larger than all', in: { nums: [4, 7, 9, 10], target: 12 }, breaks: 'Code that returns the place where a missing number would go, or that keeps the middle in the range and never ends.', catches: ['Returns the place where a missing number would go'] },
    { name: 'Smallest and largest values', in: { nums: [-1000000, 0, 1000000], target: 1000000 }, breaks: 'Code that returns the place inside the half that was cut out.', catches: ['Stops when one place is left, without looking at it', 'Returns the place inside the half that was cut out'] },
    { name: 'Smaller than all, the smallest number', in: { nums: [-999999, 0, 5], target: -1000000 }, breaks: 'A search that walks out of the list on the left side.', catches: ['Returns the place where a missing number would go'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Code that does much more than it has to. This is the largest size there is.' },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Code that stops when one place is left, without looking at it.', catches: ['Stops when one place is left, without looking at it', 'Returns the place inside the half that was cut out'] },
  ],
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
