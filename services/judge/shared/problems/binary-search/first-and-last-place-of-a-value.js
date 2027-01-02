// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'firstAndLast',
    takes: {
      nums: { type: 'int[]', label: 'Minutes in order', min: 0, max: 1000000, least: 0, upTo: 100000, most: 11 },
      target: { type: 'int', label: 'Minute to look up', min: 0, max: 1000000 },
    },
    gives: 'int[]',
    valid: ({ nums }) => nums.some((x, i) => i && x < nums[i - 1]) ? 'Minutes in order: no number may be smaller than the one before it.' : undefined,
  },
  examples: [
    { in: { nums: [8, 9, 9, 10, 10, 10, 10, 11, 13], target: 10 }, out: [3, 6], why: 'Four cars came in minute 10. They stand at the places 3, 4, 5 and 6.' },
    { in: { nums: [2, 5, 5, 7], target: 7 }, out: [3, 3], why: 'There is a single 7, so its first place is its last one too.' },
    { in: { nums: [1, 4, 4, 9], target: 6 }, out: [-1, -1], why: 'Nobody came in minute 6.' },
  ],
  hidden: [
    { name: 'Empty list', in: { nums: [], target: 3 }, breaks: 'Code that gives the place where a missing value would belong.', catches: ['Gives the place where a missing value would belong'] },
    { name: 'One entry, found', in: { nums: [5], target: 5 }, breaks: 'Code that gives the first place and the number of copies.', catches: ['Gives the first place and the number of copies', 'Takes the place behind the run for the last one'] },
    { name: 'All equal', in: { nums: [6, 6, 6, 6, 6, 6, 6], target: 6 }, breaks: 'Code that looks only at the direct neighbours of the hit.', catches: ['Looks only at the direct neighbours of the hit', 'Gives the first place and the number of copies', 'Takes the place behind the run for the last one'] },
    { name: 'Run at the beginning', in: { nums: [0, 0, 0, 2, 7, 8], target: 0 }, breaks: 'Code that takes the place behind the run for the last one.', catches: ['Looks only at the direct neighbours of the hit', 'Gives the first place and the number of copies', 'Takes the place behind the run for the last one'] },
    { name: 'Run at the end', in: { nums: [3, 4, 9, 9, 9], target: 9 }, breaks: 'Code that looks only at the direct neighbours of the hit, or that gives the first place and the number of copies.', catches: ['Looks only at the direct neighbours of the hit', 'Gives the first place and the number of copies', 'Takes the place behind the run for the last one'] },
    { name: 'Two of them', in: { nums: [1, 3, 3, 6, 8, 12], target: 3 }, breaks: 'Code that takes the place behind the run for the last one.', catches: ['Takes the place behind the run for the last one'] },
    { name: 'Earlier than all', in: { nums: [4, 4, 6], target: 1 }, breaks: 'Code that gives the place where a missing value would belong.', catches: ['Gives the place where a missing value would belong'] },
    { name: 'Later than all', in: { nums: [4, 4, 6], target: 20 }, breaks: 'Code that gives the place where a missing value would belong.', catches: ['Gives the place where a missing value would belong'] },
    { name: 'The largest minute', in: { nums: [0, 999999, 1000000, 1000000], target: 1000000 }, breaks: 'Code that gives the first place and the number of copies, or that takes the place behind the run for the last one.', catches: ['Gives the first place and the number of copies', 'Takes the place behind the run for the last one'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Code that looks only at the direct neighbours of the hit, or that gives the first place and the number of copies.', catches: ['Looks only at the direct neighbours of the hit', 'Gives the first place and the number of copies', 'Takes the place behind the run for the last one'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Code that looks only at the direct neighbours of the hit, or that takes the place behind the run for the last one.', catches: ['Looks only at the direct neighbours of the hit', 'Gives the first place and the number of copies', 'Takes the place behind the run for the last one'] },
  ],
  random(r, n = r.int(0, 11)) {
    const nums = r.ints(n, 0, n > 11 ? Math.ceil(n / 50) : 5).sort((x, y) => x - y)
    return { nums, target: n && r.chance(0.8) ? r.pick(nums) : r.int(0, 7) }
  },
  worst: (n) => ({ nums: Array(n).fill(7), target: 7 }),
  approaches: [{ code: { js: `
function border(nums, target, goLeft) {
  let lo = 0, hi = nums.length - 1, note = -1;
  while (lo <= hi) {
    const middle = (lo + hi) >> 1;
    if (nums[middle] === target) {
      note = middle;                        //@ hit
      if (goLeft) hi = middle - 1;          //@ go-left
      else lo = middle + 1;                 //@ go-right
    } else if (nums[middle] < target) {
      lo = middle + 1;                      //@ small
    } else {
      hi = middle - 1;                      //@ large
    }
  }
  return note;                              //@ note
}

function firstAndLast(nums, target) {
  const first = border(nums, target, true); //@ first
  const last = border(nums, target, false); //@ last
  return [first, last];                     //@ done
}
` } }],
}
