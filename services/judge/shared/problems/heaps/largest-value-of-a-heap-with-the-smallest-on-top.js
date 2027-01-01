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
  sections: ['binary-trees'],
  call: {
    name: 'lastAlarm',
    takes: { heap: { type: 'int[]', label: 'Alarms, a heap', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 12 } },
    gives: 'int[]',
    valid({ heap }) { const i = wrongPlace(heap); return i < 0 ? undefined : `This is no heap: ${heap[i]} at place ${i} is smaller than the ${heap[above(i)]} above it.` },
  },
  examples: [
    { in: { heap: [5, 20, 10, 25, 40, 60, 15, 30, 45] }, out: [60, 5], why: 'The last alarm rings in 60 minutes. With nine places it can stand at the places 4 to 8, counted from 0. Below each of the others hangs an alarm that rings later.' },
    { in: { heap: [3, 8, 5, 9] }, out: [9, 2], why: 'The last alarm could be at place 3, as here, or at place 2, both counted from 0.' },
    { in: { heap: [7, 7, 7] }, out: [7, 2], why: 'All three ring together. The second number only depends on the length: with different times the last one would hang on the left or on the right, never on top.' },
  ],
  hidden: [
    { name: 'One alarm', in: { heap: [12] }, breaks: 'Leaving out the top without a second thought. With one alarm the top is also the end.', catches: ['Begins one place too late'] },
    { name: 'Two alarms', in: { heap: [4, 4] }, breaks: 'Counting how often the largest number occurs. 4 stands there twice, but with two different times only the lower place can hold the last one.', catches: ['Counts how often the largest number occurs'] },
    { name: 'The first place without a child', in: { heap: [1, 2, 3, 50, 4, 5, 6] }, breaks: 'Beginning the search one place too late. With seven places it has to begin at the fourth.', catches: ['Begins one place too late', 'Takes the last place'] },
    { name: 'One level above the lowest', in: { heap: [2, 9, 4, 10, 11, 80, 70, 12] }, breaks: 'Searching the lowest level only. It holds nothing but 12. The 80 stands one level higher and has no children either.', catches: ['Looks only at the lowest level'] },
    { name: 'Hidden below a small number', in: { heap: [1, 30, 2, 31, 32, 3, 99] }, breaks: 'Going down to the larger child each time. The way leads over 30, but 99 hangs below the small 2.', catches: ['Follows the larger child down'] },
    { name: 'All at once', in: { heap: [0, 0, 0, 0, 0, 0] }, breaks: 'A start value above 0, or counting equal numbers in place of places.', catches: ['Counts how often the largest number occurs', 'Counts every place'] },
    { name: 'The largest number there can be', in: { heap: [0, 1000000000, 7, 1000000000] }, breaks: 'Searching for the largest number with a start value that is too large or too small for the limits.' },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Following one branch. In so large a tree the largest number nearly never lies at the end of the way.', catches: ['Follows the larger child down', 'Takes the last place'] },
    { name: 'Largest size, the last alarm far ahead', size: 99999, make: (r, n) => ({ heap: range(0, n).map((i) => (i === n >> 1 ? 1000000000 : i)) }), want: ({ heap }) => [1000000000, heap.length - (heap.length >> 1)], breaks: 'Beginning one place too late. The last alarm stands exactly at the first place without a child.', catches: ['Begins one place too late', 'Takes the last place'] },
  ],
  random(r, n = r.int(1, 12)) { return { heap: makeHeap(r.ints(n, 0, n > 12 ? 1000000000 : r.pick([3, 20, 60]))) } },
  worst: (n) => ({ heap: range(0, n) }),
  approaches: [{ code: { js: `
function lastAlarm(heap) {
  const first = heap.length >> 1;                        //@ first
  let largest = heap[first];                             //@ first
  for (let i = first + 1; i < heap.length; i++) {        //@ look
    if (heap[i] > largest) {                             //@ look
      largest = heap[i];                                 //@ larger
    }
  }
  return [largest, heap.length - first];                 //@ end
}
` } }],
}
