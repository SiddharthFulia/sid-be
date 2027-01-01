// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'sortNumbers',
    takes: { nums: { type: 'int[]', label: 'Numbers', min: -10000, max: 10000, least: 0, upTo: 1000, most: 8 } },
    gives: 'int[]',
  },
  examples: [
    { in: { nums: [5, 2, 8, 1, 6, 3] }, out: [1, 2, 3, 5, 6, 8], why: 'The same six numbers, each one followed by the next larger one.' },
    { in: { nums: [4, 7, 4] }, out: [4, 4, 7], why: 'Both 4 stay in the list. Equal numbers stand next to each other.' },
    { in: { nums: [0, -3, 12] }, out: [-3, 0, 12], why: 'A negative number is smaller than 0.' },
  ],
  cases: [
    { name: 'Empty list', in: { nums: [] } },
    { name: 'One number', in: { nums: [9] } },
    { name: 'Two in the wrong order', in: { nums: [2, 1] } },
    { name: 'Sorted already', in: { nums: [1, 2, 3, 5, 8] } },
    { name: 'From large to small', in: { nums: [9, 7, 5, 3, 2, 1] } },
    { name: 'All the same', in: { nums: [6, 6, 6, 6] } },
    { name: 'The smallest at the end', in: { nums: [4, 5, 6, 7, 1] } },
    { name: 'Smallest and largest values', in: { nums: [10000, 0, -10000, 10000] } },
  ],
  large: [200, 1000],
  random(r, n = r.int(0, 8)) { const most = n > 8 ? 10000 : r.pick([4, 12, 40]); return { nums: r.ints(n, r.chance(0.7) ? 0 : -most, most) } },
  worst: (n) => ({ nums: Array.from({ length: n }, (_, i) => n - i) }),
  approaches: [{ code: { js: `
function sortNumbers(nums) {
  for (let i = 1; i < nums.length; i++) {
    const x = nums[i];                                            //@ take
    let place = i;                                                //@ take
    while (place > 0 && nums[place - 1] > x) {                    //@ move
      nums[place] = nums[place - 1];                              //@ move
      place--;                                                    //@ move
    }
    nums[place] = x;                                              //@ put
  }
  return nums;                                                    //@ end
}
` } }],
}
