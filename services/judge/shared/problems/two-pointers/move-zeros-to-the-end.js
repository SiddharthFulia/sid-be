// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['arrays'],
  call: {
    name: 'moveZeros',
    takes: { nums: { type: 'int[]', label: 'Numbers', min: -1000000, max: 1000000, least: 1, upTo: 100000, most: 10 } },
    gives: 'int[]',
  },
  examples: [
    { in: { nums: [0, 7, 0, 0, 3, 5, 0, 2] }, out: [7, 3, 5, 2, 0, 0, 0, 0], why: '7, 3, 5 and 2 stand in the same order as before. The four zeros follow them.' },
    { in: { nums: [4, 1, 6] }, out: [4, 1, 6], why: 'There is no zero, so nothing has to move. It is not asked to sort the numbers.' },
    { in: { nums: [0, 0, -3] }, out: [-3, 0, 0], why: 'A negative number is not empty. It moves past both zeros.' },
  ],
  cases: [
    { name: 'One zero', in: { nums: [0] } },
    { name: 'One number', in: { nums: [8] } },
    { name: 'Only zeros', in: { nums: [0, 0, 0, 0] } },
    { name: 'Zeros at the end already', in: { nums: [5, 2, 0, 0] } },
    { name: 'Zeros side by side', in: { nums: [9, 0, 0, 0, 1] } },
    { name: 'Every second one', in: { nums: [0, 1, 0, 2, 0, 3] } },
    { name: 'Largest and smallest values', in: { nums: [0, -1000000, 0, 1000000] } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 10)) => ({ nums: r.list(n, () => (r.chance(0.45) ? 0 : r.int(-9, n > 10 ? 1000000 : 40))) }),
  worst: (n) => ({ nums: Array.from({ length: n }, (_, i) => (i % 2 ? i : 0)) }),
  approaches: [{ code: { js: `
function moveZeros(nums) {
  let write = 0;                                             //@ start
  for (let read = 0; read < nums.length; read++) {           //@ start
    if (nums[read] !== 0) {                                  //@ read
      [nums[write], nums[read]] = [nums[read], nums[write]]; //@ swap
      write++;                                               //@ swap
    }
  }
  return nums;                                               //@ end
}
` } }],
}
