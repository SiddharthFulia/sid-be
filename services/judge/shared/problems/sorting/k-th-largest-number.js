// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['heaps'],
  call: {
    name: 'kthLargest',
    takes: {
      nums: { type: 'int[]', label: 'Numbers', min: -1000000, max: 1000000, least: 1, upTo: 100000, most: 10 },
      k: { type: 'int', label: 'Place k', min: 1, max: 100000 },
    },
    gives: 'int',
    valid: ({ nums, k }) => (k > nums.length ? `k: there are only ${nums.length} numbers.` : undefined),
  },
  examples: [
    { in: { nums: [14, 3, 27, 9, 27, 18, 6], k: 3 }, out: 18, why: 'From the top the numbers are 27, 27, 18, 14, 9, 6, 3. The third one is 18.' },
    { in: { nums: [5, 40, 8, 100], k: 2 }, out: 40, why: 'Only 100 is larger than 40.' },
    { in: { nums: [-4, -9, -4], k: 3 }, out: -9, why: 'With as many places as numbers, the last place belongs to the smallest number.' },
  ],
  cases: [
    { name: 'One number', in: { nums: [7], k: 1 } },
    { name: 'All the same', in: { nums: [5, 5, 5, 5], k: 3 } },
    { name: 'The largest', in: { nums: [2, 11, 9, 4], k: 1 } },
    { name: 'The smallest', in: { nums: [12, 2, 30, 9, 4], k: 5 } },
    { name: 'Only negative numbers', in: { nums: [-3, -20, -100, -7], k: 2 } },
    { name: 'Sorted already', in: { nums: [1, 2, 2, 3, 10, 21], k: 4 } },
    { name: 'Smallest and largest values', in: { nums: [1000000, -1000000, 0, 999999], k: 4 } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 10)) {
    const far = Math.min(1000000, Math.max(24, 3 * n))
    return { nums: r.ints(n, r.chance(0.7) ? 0 : -far, far), k: r.int(1, n) }
  },
  worst: (n) => ({ nums: range(0, n), k: Math.ceil(n / 2) }),
  approaches: [{ code: { js: `
function kthLargest(nums, k) {
  while (true) {
    const pivot = nums[nums.length >> 1];                         //@ pick
    const larger = nums.filter((x) => x > pivot);                  //@ split
    const smaller = nums.filter((x) => x < pivot);                 //@ split
    const equal = nums.length - larger.length - smaller.length;    //@ split
    if (k <= larger.length) {
      nums = larger;                                               //@ up
    } else if (k <= larger.length + equal) {
      return pivot;                                                //@ found
    } else {
      k -= larger.length + equal;                                  //@ down
      nums = smaller;                                              //@ down
    }
  }
}
` } }],
}
