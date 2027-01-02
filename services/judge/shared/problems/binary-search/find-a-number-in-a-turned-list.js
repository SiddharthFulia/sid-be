// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'findOnBelt',
    takes: {
      nums: { type: 'int[]', label: 'Numbers on the belt', min: -1000000, max: 1000000, least: 0, upTo: 100000, most: 11 },
      target: { type: 'int', label: 'Number to find', min: -1000000, max: 1000000 },
    },
    gives: 'int',
    valid({ nums }) {
      let drops = 0
      for (let i = 0; i < nums.length; i++) if (nums[i] >= nums[(i + 1) % nums.length]) drops++
      return drops > 1 ? 'Numbers on the belt: they have to rise all the way round, with one drop at most and no number twice.' : undefined
    },
  },
  examples: [
    { in: { nums: [31, 42, 3, 5, 8, 12, 19, 23], target: 3 }, out: 2, why: 'The list drops from 42 to 3. The number 3 is the smallest and stands at place 2.' },
    { in: { nums: [9, 14, 1, 6], target: 9 }, out: 0, why: 'The number stands at the very beginning, although it is not the smallest.' },
    { in: { nums: [2, 4, 7, 11], target: 5 }, out: -1, why: 'This list was not turned at all, and there is no 5 in it.' },
  ],
  hidden: [
    { name: 'Empty belt', in: { nums: [], target: 1 }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'One number', in: { nums: [4], target: 4 }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'Two numbers, turned', in: { nums: [8, 3], target: 3 }, breaks: 'Code that takes a left half of one number for unsorted.', catches: ['Searches as if the list were sorted throughout', 'Takes a left half of one number for unsorted', 'Gives the place in sorted order, not in the list'] },
    { name: 'Turned by one place', in: { nums: [30, 2, 6, 11, 17, 25], target: 25 }, breaks: 'Code that leaves out the first number of the sorted half.', catches: ['Leaves out the first number of the sorted half', 'Gives the place in sorted order, not in the list'] },
    { name: 'The smallest at the end of four', in: { nums: [4, 9, 20, 1], target: 1 }, breaks: 'Code that searches as if the list were sorted throughout.', catches: ['Searches as if the list were sorted throughout', 'Takes a left half of one number for unsorted', 'Gives the place in sorted order, not in the list'] },
    { name: 'The smallest at the end of eight', in: { nums: [10, 12, 15, 21, 28, 33, 40, 2], target: 2 }, breaks: 'Code that gives the place in sorted order, not in the list.', catches: ['Searches as if the list were sorted throughout', 'Takes a left half of one number for unsorted', 'Gives the place in sorted order, not in the list'] },
    { name: 'Turned by one, found at the end', in: { nums: [42, 3, 8, 19], target: 19 }, breaks: 'Code that leaves out the first number of the sorted half.', catches: ['Leaves out the first number of the sorted half', 'Gives the place in sorted order, not in the list'] },
    { name: 'Not turned at all', in: { nums: [3, 6, 8, 15, 22], target: 6 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Larger than all', in: { nums: [12, 18, 2, 7], target: 40 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Smallest and largest values', in: { nums: [0, 1000000, -1000000, -5], target: 1000000 }, breaks: 'Code that gives the place in sorted order, not in the list.', catches: ['Gives the place in sorted order, not in the list'] },
    { name: 'The smallest number behind the drop', in: { nums: [7, 9, -1000000, 3], target: -1000000 }, breaks: 'Code that looks for the drop and leaves out the very number behind it.', catches: ['Searches as if the list were sorted throughout', 'Gives the place in sorted order, not in the list'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Code that searches as if the list were sorted throughout.', catches: ['Searches as if the list were sorted throughout', 'Gives the place in sorted order, not in the list'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Code that searches as if the list were sorted throughout.', catches: ['Searches as if the list were sorted throughout', 'Gives the place in sorted order, not in the list'] },
  ],
  random(r, n = r.int(0, 10)) {
    let x = r.int(-9, 5)
    const sorted = r.list(n, () => (x += r.int(1, n > 10 ? 10 : 4))), cut = n ? r.int(0, n - 1) : 0
    return { nums: [...sorted.slice(cut), ...sorted.slice(0, cut)], target: n && r.chance(0.7) ? r.pick(sorted) : r.int(-10, 30) }
  },
  worst: (n) => ({ nums: Array.from({ length: n }, (_, i) => 2 * ((i + (n >> 1)) % n)), target: 2 * (n >> 1) - 2 }),
  approaches: [{ code: { js: `
function findOnBelt(nums, target) {
  let lo = 0, hi = nums.length - 1;                 //@ begin
  while (lo <= hi) {
    const middle = (lo + hi) >> 1, x = nums[middle];
    if (x === target) return middle;                //@ found
    let goLeft;
    if (nums[lo] <= x) goLeft = nums[lo] <= target && target < x;   //@ left
    else goLeft = !(x < target && target <= nums[hi]);              //@ right
    if (goLeft) hi = middle - 1;                    //@ go-left
    else lo = middle + 1;                           //@ go-right
  }
  return -1;                                        //@ none
}
` } }],
}
