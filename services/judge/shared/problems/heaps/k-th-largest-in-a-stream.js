// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['design'],
  call: {
    name: 'marksToBeat',
    takes: {
      nums: { type: 'int[]', label: 'Results, in the order they come', min: -1000000, max: 1000000, least: 1, upTo: 50000, most: 10 },
      k: { type: 'int', label: 'Places k', min: 1, max: 10000 },
    },
    gives: 'int[]',
    valid: ({ nums, k }) => (k > nums.length ? `k: with ${nums.length} results there is no place ${k}.` : undefined),
  },
  examples: [
    { in: { nums: [12, 30, 18, 25, 18, 40, 9], k: 3 }, out: [12, 18, 18, 25, 25], why: 'After three results the third largest is 12. With 25 the best three are 30, 25, 18. The second 18 changes nothing, 40 lifts the mark to 25, and 9 is too small.' },
    { in: { nums: [20, 20, 15, 20], k: 2 }, out: [20, 20, 20], why: 'The first two are equal and fill both places. The 15 does not get in.' },
    { in: { nums: [5, 3, 8, 8, 6], k: 1 }, out: [5, 5, 8, 8, 8], why: 'With one place the mark is the largest result so far.' },
  ],
  cases: [
    { name: 'One result', in: { nums: [7], k: 1 } },
    { name: 'As many places as results', in: { nums: [9, 2, 6, 4], k: 4 } },
    { name: 'All the same', in: { nums: [5, 5, 5, 5], k: 2 } },
    { name: 'Rising results', in: { nums: [1, 2, 3, 4, 5, 6], k: 2 } },
    { name: 'Falling results', in: { nums: [6, 5, 4, 3, 2, 1], k: 3 } },
    { name: 'Only negative results', in: { nums: [-8, -3, -9, -1, -4], k: 2 } },
    { name: 'Smallest and largest results', in: { nums: [-1000000, 1000000, 0, 1000000], k: 2 } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 10)) {
    const far = Math.min(1000000, Math.max(12, 5 * n))
    return { nums: r.ints(n, r.chance(0.7) ? 0 : -far, far), k: r.int(1, Math.min(n, 10000)) }
  },
  worst: (n) => ({ nums: range(0, n), k: Math.ceil(n / 5) }),
  approaches: [{ code: { js: `
function marksToBeat(nums, k) {
  const heap = [], marks = [];
  for (const x of nums) {
    if (heap.length < k) {                    //@ fill
      heap.push(x);                           //@ fill
      rise(heap, heap.length - 1);            //@ fill
    } else if (x > heap[0]) {                 //@ compare
      heap[0] = x;                            //@ replace
      sink(heap, 0);                          //@ replace
    }
    if (heap.length === k) marks.push(heap[0]);   //@ mark
  }
  return marks;                               //@ end
}

function rise(heap, i) {
  while (i > 0 && heap[i] < heap[(i - 1) >> 1]) {
    const up = (i - 1) >> 1;
    [heap[i], heap[up]] = [heap[up], heap[i]];
    i = up;
  }
}

function sink(heap, i) {
  while (true) {
    let child = 2 * i + 1;
    if (child + 1 < heap.length && heap[child + 1] < heap[child]) child++;
    if (child >= heap.length || heap[child] >= heap[i]) return;
    [heap[i], heap[child]] = [heap[child], heap[i]];
    i = child;
  }
}
` } }],
}
