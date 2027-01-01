// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['sorting'],
  call: {
    name: 'heapSort',
    takes: { nums: { type: 'int[]', label: 'Weights', min: 0, max: 1000000000, least: 0, upTo: 100000, most: 10 } },
    gives: 'int[]',
  },
  examples: [
    { in: { nums: [6, 9, 2, 8, 5, 7, 4] }, out: [2, 4, 5, 6, 7, 8, 9], why: 'All seven weights are there again, each at most as large as the one behind it.' },
    { in: { nums: [30, 7, 30, 100, 7] }, out: [7, 7, 30, 30, 100], why: 'Equal weights stay side by side. None of them gets lost.' },
    { in: { nums: [3, 2, 1] }, out: [1, 2, 3], why: 'Falling order is turned around. For some methods this is the slowest start, here it must not matter.' },
  ],
  cases: [
    { name: 'Empty list', in: { nums: [] } },
    { name: 'One crate', in: { nums: [5] } },
    { name: 'Two in the wrong order', in: { nums: [2, 1] } },
    { name: 'In order already', in: { nums: [1, 2, 3, 4, 5, 6] } },
    { name: 'All the same', in: { nums: [4, 4, 4, 4] } },
    { name: 'One, two and three digits', in: { nums: [100, 9, 10, 1] } },
    { name: 'The last value has no neighbour', in: { nums: [1, 5, 2, 4, 3, 9] } },
    { name: 'Smallest and largest weights', in: { nums: [1000000000, 0, 999999999, 1000000000, 0] } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(0, 10)) => ({ nums: r.ints(n, n > 10 ? 0 : 1, n > 10 ? 9999 : 25) }),
  worst: (n) => ({ nums: range(0, n).map((i) => (i * 7919) % 100003) }),
  approaches: [{ code: { js: `
function heapSort(nums) {
  const n = nums.length;
  for (let i = (n >> 1) - 1; i >= 0; i--) {              //@ build
    sink(nums, i, n);                                    //@ build
  }
  for (let last = n - 1; last > 0; last--) {
    [nums[0], nums[last]] = [nums[last], nums[0]];       //@ take
    sink(nums, 0, last);
  }
  return nums;                                           //@ end
}

function sink(nums, i, size) {
  while (true) {
    let child = 2 * i + 1;
    if (child + 1 < size && nums[child + 1] > nums[child]) {   //@ larger
      child++;                                           //@ right
    }
    if (child >= size || nums[child] <= nums[i]) return; //@ stay
    [nums[i], nums[child]] = [nums[child], nums[i]];     //@ sink
    i = child;                                           //@ sink
  }
}
` } }],
}
