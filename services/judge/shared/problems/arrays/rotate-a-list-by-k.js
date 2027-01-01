// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['two-pointers'],
  call: {
    name: 'turnList',
    takes: {
      nums: { type: 'int[]', label: 'Numbers', min: -1000000, max: 1000000, least: 0, upTo: 100000, most: 9 },
      k: { type: 'int', label: 'Places', min: 0, max: 1000000000, most: 99 },
    },
    gives: 'int[]',
  },
  examples: [
    { in: { nums: [8, 3, 5, 1, 9, 6], k: 2 }, out: [9, 6, 8, 3, 5, 1], why: 'The 8 moves from place 0 to place 2. The 9 and the 6 fall off the end and come back at the front, still in this order.' },
    { in: { nums: [4, 7, 2], k: 4 }, out: [2, 4, 7], why: 'After 3 places everything is back where it was. So 4 places are the same as 1.' },
    { in: { nums: [5, 1], k: 0 }, out: [5, 1], why: 'With k = 0 nothing moves, the list stays as it is.' },
  ],
  cases: [
    { name: 'Empty list', in: { nums: [], k: 3 } },
    { name: 'One number', in: { nums: [7], k: 5 } },
    { name: 'Once around', in: { nums: [1, 2, 3, 4], k: 4 } },
    { name: 'One place', in: { nums: [1, 2, 3, 4, 5], k: 1 } },
    { name: 'More than half', in: { nums: [1, 2, 3, 4, 5], k: 4 } },
    { name: 'Exactly half', in: { nums: [1, 2, 3, 4], k: 2 } },
    { name: 'Many times around', in: { nums: [6, 0, -2], k: 98 } },
    { name: 'The largest k', in: { nums: [10, 20, 30, 40, 50, 60, 70], k: 1000000000 } },
    { name: 'Smallest and largest number', in: { nums: [-1000000, 1000000, 0], k: 1 } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(0, 8)) => ({ nums: r.ints(n, n > 8 ? -1000 : 0, n > 8 ? 1000 : 20), k: r.int(0, n > 8 ? 3 * n : 14) }),
  worst: (n) => ({ nums: range(0, n), k: n - 1 }),
  approaches: [{ code: { js: `
function turnList(nums, k) {
  function turnAround(lo, hi) {
    for (; lo < hi; lo++, hi--) {
      [nums[lo], nums[hi]] = [nums[hi], nums[lo]];    //@ swap
    }
  }

  const n = nums.length;
  if (n === 0) return nums;                           //@ empty
  k %= n;                                             //@ rest
  turnAround(0, n - 1);                               //@ all
  turnAround(0, k - 1);                               //@ first
  turnAround(k, n - 1);                               //@ second
  return nums;                                        //@ end
}
` } }],
}
