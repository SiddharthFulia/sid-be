// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'quickSort',
    takes: { nums: { type: 'int[]', label: 'Numbers', min: -1000000, max: 1000000, least: 0, upTo: 100000, most: 9 } },
    gives: 'int[]',
  },
  examples: [
    { in: { nums: [6, 3, 8, 1, 6, 9, 2, 6] }, out: [1, 2, 3, 6, 6, 6, 8, 9], why: 'All eight numbers are still there, and the three 6 stand side by side.' },
    { in: { nums: [20, -7, 5, 11] }, out: [-7, 5, 11, 20], why: 'Negative numbers come before the others.' },
    { in: { nums: [4, 4, 4] }, out: [4, 4, 4], why: 'There is nothing smaller and nothing larger than 4.' },
  ],
  cases: [
    { name: 'Empty list', in: { nums: [] } },
    { name: 'One number', in: { nums: [3] } },
    { name: 'Two in the wrong order', in: { nums: [2, 1] } },
    { name: 'Sorted already', in: { nums: [1, 2, 3, 4, 5, 6, 7, 8] } },
    { name: 'From large to small', in: { nums: [9, 7, 6, 4, 3, 2, 0] } },
    { name: 'Only two different values', in: { nums: [1, 0, 1, 1, 0, 0, 1, 0] } },
    { name: 'Smallest and largest values', in: { nums: [1000000, -1000000, 0, 1000000, -1000000] } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(0, 9)) { const most = n > 9 ? Math.min(1000000, 3 * n) : r.pick([3, 9, 40]); return { nums: r.ints(n, r.chance(0.5) ? 0 : -most, most) } },
  worst: (n) => ({ nums: Array.from({ length: n }, (_, i) => 5 - (i % 3)) }),
  approaches: [{ code: { js: `
function quickSort(nums) {
  sortPart(nums, 0, nums.length - 1);
  return nums;                                              //@ end
}

function sortPart(nums, lo, hi) {
  if (lo >= hi) return;                                     //@ small
  const pivot = nums[lo + Math.floor(Math.random() * (hi - lo + 1))];   //@ pick
  let small = lo, i = lo, large = hi;                       //@ pick
  while (i <= large) {
    if (nums[i] < pivot) {                                  //@ less
      swap(nums, small++, i++);                             //@ less
    } else if (nums[i] > pivot) {                           //@ more
      swap(nums, i, large--);                               //@ more
    } else {
      i++;                                                  //@ equal
    }
  }
  sortPart(nums, lo, small - 1);                            //@ done
  sortPart(nums, large + 1, hi);                            //@ done
}

function swap(nums, i, j) {
  const old = nums[i];
  nums[i] = nums[j];
  nums[j] = old;
}
` } }],
}
