// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['design'],
  call: {
    name: 'middleValues',
    takes: { nums: { type: 'int[]', label: 'Numbers, as they arrive', min: -1000000000, max: 1000000000, least: 1, upTo: 50000, most: 10 } },
    gives: 'double[]',
  },
  examples: [
    { in: { nums: [7, 2, 9, 4, 15, 4] }, out: [7, 4.5, 7, 5.5, 7, 5.5], why: 'After three numbers the order is 2, 7, 9, so 7 is in the middle. After four it is 2, 4, 7, 9, and halfway between 4 and 7 lies 5.5.' },
    { in: { nums: [10, 20, 30, 1000] }, out: [10, 15, 20, 25], why: 'One very large number moves the middle only from 20 to 25. The average would jump to 265.' },
    { in: { nums: [-5, -5, -6] }, out: [-5, -5, -5], why: 'Equal numbers count one by one. Sorted they are -6, -5, -5.' },
  ],
  cases: [
    { name: 'One number', in: { nums: [42] } },
    { name: 'Rising numbers', in: { nums: [1, 2, 3, 4, 5, 6] } },
    { name: 'Falling numbers', in: { nums: [9, 7, 5, 3, 1] } },
    { name: 'All the same', in: { nums: [3, 3, 3, 3] } },
    { name: 'From both ends towards the middle', in: { nums: [1, 10, 2, 9, 3, 8, 4, 7] } },
    { name: 'A mean below zero', in: { nums: [-3, 0, -7, -2] } },
    { name: 'Smallest and largest numbers', in: { nums: [1000000000, 1000000000, -1000000000, -1000000000] } },
  ],
  large: [1000, 50000],
  random: (r, n = r.int(1, 10)) => ({ nums: r.ints(n, r.chance(0.7) ? 0 : -9, n > 10 ? 10 * n : 20) }),
  worst: (n) => ({ nums: range(0, n).map((i) => (i % 2 ? i : -i)) }),
  approaches: [{ code: { js: `
function middleValues(nums) {
  const low = [], high = [];   // low holds negative numbers, so its largest is on top
  const middles = [];
  for (const x of nums) {
    if (low.length === 0 || x <= -low[0]) {                       //@ lower
      add(low, -x);                                               //@ lower
    } else {                                                      //@ upper
      add(high, x);                                               //@ upper
    }
    if (low.length > high.length + 1) {                           //@ down
      add(high, -takeSmallest(low));                              //@ down
    } else if (high.length > low.length) {                        //@ up
      add(low, -takeSmallest(high));                              //@ up
    }
    if (low.length > high.length) {                               //@ odd
      middles.push(-low[0]);                                      //@ odd
    } else {                                                      //@ even
      middles.push((high[0] - low[0]) / 2);                       //@ even
    }
  }
  return middles;                                                 //@ end
}

function add(heap, x) {
  let i = heap.push(x) - 1;
  while (i > 0 && heap[i] < heap[(i - 1) >> 1]) {
    const up = (i - 1) >> 1;
    [heap[i], heap[up]] = [heap[up], heap[i]];
    i = up;
  }
}

function takeSmallest(heap) {
  const top = heap[0], last = heap.pop();
  if (heap.length === 0) return top;
  heap[0] = last;
  let i = 0;
  while (true) {
    let child = 2 * i + 1;
    if (child + 1 < heap.length && heap[child + 1] < heap[child]) child++;
    if (child >= heap.length || heap[child] >= heap[i]) return top;
    [heap[i], heap[child]] = [heap[child], heap[i]];
    i = child;
  }
}
` } }],
}
