// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'makeHeap',
    takes: { nums: { type: 'int[]', label: 'Numbers', min: -1000000000, max: 1000000000, least: 0, upTo: 50000, most: 12 } },
    gives: 'int[]',
  },
  same(got, want, { nums }) {
    if (!Array.isArray(got) || got.length !== nums.length) return false
    if (got.some((x, i) => i && got[(i - 1) >> 1] > x)) return false
    const a = [...got].sort((x, y) => x - y), b = [...nums].sort((x, y) => x - y)
    return a.every((x, i) => x === b[i])
  },
  examples: [
    { in: { nums: [9, 4, 8, 1, 6, 3, 7] }, out: [1, 4, 3, 9, 6, 8, 7], why: 'Below 1 stand 4 and 3, below 4 stand 9 and 6, below 3 stand 8 and 7. The sorted list 1, 3, 4, 6, 7, 8, 9 would be right as well.' },
    { in: { nums: [5, 2, 5, 2] }, out: [2, 2, 5, 5], why: 'Equal values may stand above each other. All four have to be there again.' },
    { in: { nums: [1, 6, 2, 7] }, out: [1, 6, 2, 7], why: 'This is a heap already, so nothing has to be done.' },
  ],
  cases: [
    { name: 'Empty list', in: { nums: [] } },
    { name: 'One value', in: { nums: [8] } },
    { name: 'Two in the wrong order', in: { nums: [3, 1] } },
    { name: 'Falling order', in: { nums: [9, 8, 7, 6, 5, 4, 3, 2, 1] } },
    { name: 'The smallest is at the very end', in: { nums: [2, 3, 4, 5, 6, 7, 8, 1] } },
    { name: 'The largest is in front', in: { nums: [30, 1, 2, 3, 4, 5, 6, 7, 8, 9] } },
    { name: 'All the same', in: { nums: [4, 4, 4, 4, 4] } },
    { name: 'Only the last pair is wrong', in: { nums: [1, 2, 3, 9, 5, 6, 7, 8] } },
    { name: 'Smallest and largest values', in: { nums: [1000000000, 0, -1000000000, 1000000000] } },
  ],
  large: [1000, 50000],
  random: (r, n = r.int(0, 12)) => ({ nums: r.ints(n, n > 12 ? -5 * n : -4, n > 12 ? 5 * n : 20) }),
  worst: (n) => ({ nums: range(0, n).map((i) => n - i) }),
  approaches: [{ code: { js: `
function makeHeap(nums) {
  const n = nums.length;
  for (let i = (n >> 1) - 1; i >= 0; i--) {            //@ start
    let at = i;                                        //@ start
    while (true) {
      let child = 2 * at + 1;                          //@ smaller
      if (child + 1 < n && nums[child + 1] < nums[child]) {   //@ smaller
        child++;                                       //@ right
      }
      if (child >= n || nums[child] >= nums[at]) break;   //@ stay
      [nums[at], nums[child]] = [nums[child], nums[at]];  //@ sink
      at = child;                                      //@ sink
    }
  }
  return nums;                                         //@ end
}
` } }],
}
