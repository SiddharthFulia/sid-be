// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const above = (i) => (i - 1) >> 1
const wrongPlace = (heap) => heap.findIndex((v, i) => i && v < heap[above(i)])
function makeHeap(nums) {
  for (let start = above(nums.length - 1); start >= 0; start--) for (let i = start; ;) {
    let first = i
    for (const kid of [2 * i + 1, 2 * i + 2]) if (kid < nums.length && nums[kid] < nums[first]) first = kid
    if (first === i) break
    ;[nums[i], nums[first]] = [nums[first], nums[i]]
    i = first
  }
  return nums
}
export default {
  level: 'easy',
  call: {
    name: 'addToHeap',
    takes: {
      heap: { type: 'int[]', label: 'A heap', min: 1, max: 1000000, least: 0, upTo: 50000, most: 12 },
      x: { type: 'int', label: 'New value x', min: 1, max: 1000000, most: 9999 },
    },
    gives: 'int[]',
    valid({ heap }) { const i = wrongPlace(heap); return i < 0 ? undefined : `This is no heap: ${heap[i]} at place ${i} is smaller than the ${heap[above(i)]} above it.` },
  },
  same(got, want, { heap, x }) {
    if (!Array.isArray(got) || got.length !== heap.length + 1 || wrongPlace(got) >= 0) return false
    const a = [...got].sort((p, q) => p - q), b = [...heap, x].sort((p, q) => p - q)
    return a.every((v, i) => v === b[i])
  },
  examples: [
    { in: { heap: [2, 5, 3, 9, 7, 8, 6, 12, 10], x: 4 }, out: [2, 4, 3, 9, 5, 8, 6, 12, 10, 7], why: '4 is smaller than 7 and 5, so it may stand above both. 2 is smaller still and stays on top.' },
    { in: { heap: [1, 4, 2], x: 9 }, out: [1, 4, 2, 9], why: 'Below 4 there is room, and 9 is larger. Nothing else has to move.' },
    { in: { heap: [3, 5, 8, 6], x: 1 }, out: [1, 3, 8, 6, 5], why: 'The new value is the smallest of all. So it has to be on top in every right answer.' },
  ],
  cases: [
    { name: 'The heap is empty', in: { heap: [], x: 5 } },
    { name: 'One value, the new one is smaller', in: { heap: [7], x: 3 } },
    { name: 'One value, the new one is larger', in: { heap: [3], x: 7 } },
    { name: 'All the way to the top', in: { heap: [2, 3, 4, 5, 6, 7, 8], x: 1 } },
    { name: 'The new place is on the right', in: { heap: [4, 9, 6, 12, 11, 10], x: 5 } },
    { name: 'As large as the one above', in: { heap: [1, 6, 2], x: 6 } },
    { name: 'All the same', in: { heap: [5, 5, 5, 5, 5], x: 5 } },
    { name: 'Two steps up', in: { heap: [10, 20, 15, 30, 40, 50, 60, 35, 45], x: 18 } },
    { name: 'The largest value of all', in: { heap: [1, 2, 3, 1000000], x: 1000000 } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(0, 11)) { const high = n > 11 ? 9999 : r.pick([6, 20, 40]); return { heap: makeHeap(r.ints(n, 1, high)), x: r.int(1, r.chance(0.5) ? Math.max(2, high >> 2) : high) } },
  worst: (n) => ({ heap: range(0, n).map((i) => 2 + (i >> 3)), x: 1 }),
  approaches: [{ code: { js: `
function addToHeap(heap, x) {
  let i = heap.push(x) - 1;                               //@ grow
  while (i > 0 && heap[(i - 1) >> 1] > x) {               //@ look
    heap[i] = heap[(i - 1) >> 1];                         //@ down
    i = (i - 1) >> 1;                                     //@ down
  }
  heap[i] = x;                                            //@ write
  return heap;                                            //@ end
}
` } }],
}
