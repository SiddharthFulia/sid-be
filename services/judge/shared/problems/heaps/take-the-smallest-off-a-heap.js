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
    name: 'takeSmallest',
    takes: { heap: { type: 'int[]', label: 'A heap', min: 1, max: 1000000, least: 1, upTo: 100000, most: 12 } },
    gives: 'int[]',
    valid({ heap }) { const i = wrongPlace(heap); return i < 0 ? undefined : `This is no heap: ${heap[i]} at place ${i} is smaller than the ${heap[above(i)]} above it.` },
  },
  same(got, want, { heap }) {
    if (!Array.isArray(got) || got.length !== heap.length - 1 || wrongPlace(got) >= 0) return false
    const a = [...got].sort((p, q) => p - q), b = [...heap].sort((p, q) => p - q).slice(1)
    return a.every((v, i) => v === b[i])
  },
  examples: [
    { in: { heap: [3, 5, 4, 9, 6, 7, 8, 12] }, out: [4, 5, 7, 9, 6, 12, 8], why: 'The 3 is gone. Of the numbers that are left, 4 is the smallest, so it has to be on top. 7 stands above 12 and 8, and 5 above 9 and 6.' },
    { in: { heap: [2, 6, 3] }, out: [3, 6], why: 'Two tubs are left. The smaller number goes on top, the other one hangs below it.' },
    { in: { heap: [1, 1, 8, 2, 9] }, out: [1, 2, 8, 9], why: 'Two tubs are good for one more day. Only one of them is taken, and the other moves up to the top.' },
  ],
  hidden: [
    { name: 'A heap of one tub', in: { heap: [5] }, breaks: 'Putting the last number on top again after it was taken. The only tub is the first and the last one, and an empty list is left.' },
    { name: 'Two tubs', in: { heap: [4, 9] }, breaks: 'Looking for children that are no longer there. One number is left, and nothing hangs below it.' },
    { name: 'Three tubs', in: { heap: [1, 2, 3] }, breaks: 'Comparing only where there are two children. 3 comes to the top, and the only number below it is smaller.', catches: ['Stops where only one child is left'] },
    { name: 'The smaller child hangs on the right', in: { heap: [1, 4, 2, 8, 9, 5] }, breaks: 'Swapping with the first child that is smaller. 4 is smaller than 5, but then it stands above the 2.', catches: ['Sinks to the first child that is smaller', 'Sinks to the larger child'] },
    { name: 'A lone child far down', in: { heap: [1, 2, 8, 4, 9, 9, 9, 5, 9] }, breaks: 'Stopping one level too early. The last parent has a left child only, and 9 has to sink below this 5 as well.', catches: ['Stops where only one child is left', 'Sinks only one step'] },
    { name: 'The last number belongs far up', in: { heap: [1, 2, 3, 20, 30, 4, 5, 40, 50, 60, 70, 6] }, breaks: 'Putting the last number into a gap at the bottom and leaving it there. 6 would hang below 40.', catches: ['Fills the gap at the bottom and never looks up'] },
    { name: 'All equal', in: { heap: [6, 6, 6, 6, 6, 6] }, breaks: 'Taking away every tub with the smallest number. Only one of the six is taken.' },
    { name: 'Smallest and largest numbers', in: { heap: [1, 1, 1000000, 1, 1000000, 1000000, 1000000, 1000000] }, breaks: 'Stopping after one step. The last number has to sink as deep as it can.', catches: ['Sinks only one step'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Mistakes that only show far down in the tree, at the last level or where a place has one child.', catches: ['Moves everything one place up'] },
    { name: 'Largest size, sorted', size: 100000, make: 'worst', breaks: 'Stopping too early: the last number is the largest of all and has to sink through all levels.', catches: ['Sinks only one step'] },
  ],
  random(r, n = r.int(1, 11)) { return { heap: makeHeap(r.ints(n, 1, n > 11 ? 1000000 : r.pick([6, 20, 40]))) } },
  worst: (n) => ({ heap: range(1, n + 1) }),
  approaches: [{ code: { js: `
function takeSmallest(heap) {
  const last = heap.pop();                               //@ last
  if (heap.length === 0) return heap;                    //@ empty
  heap[0] = last;                                        //@ top
  let i = 0;                                             //@ top
  while (2 * i + 1 < heap.length) {                      //@ look
    let child = 2 * i + 1;                               //@ look
    if (child + 1 < heap.length && heap[child + 1] < heap[child]) child++;   //@ look
    if (heap[child] >= heap[i]) break;                   //@ look stay
    [heap[i], heap[child]] = [heap[child], heap[i]];     //@ sink
    i = child;                                           //@ sink
  }
  return heap;                                           //@ end
}
` } }],
}
