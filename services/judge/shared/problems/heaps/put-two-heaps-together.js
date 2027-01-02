// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const kidsOf = (i, n) => [2 * i + 1, 2 * i + 2].filter((k) => k < n)
const upFrom = (i) => (i - 1) >> 1
const isHeap = (list) => list.every((x, i) => !i || list[upFrom(i)] <= x)
function sink(heap, i) {
  const way = [i]
  for (;;) {
    let first = i
    for (const kid of kidsOf(i, heap.length)) if (heap[kid] < heap[first]) first = kid
    if (first === i) return way
    ;[heap[i], heap[first]] = [heap[first], heap[i]]
    way.push(i = first)
  }
}
const heaped = (list) => { const heap = [...list]; for (let i = (heap.length >> 1) - 1; i >= 0; i--) sink(heap, i); return heap }
export default {
  level: 'easy',
  call: {
    name: 'joinHeaps',
    takes: {
      ours: { type: 'int[]', label: 'Our heap', min: 0, max: 1000000, least: 0, upTo: 100000, most: 6 },
      theirs: { type: 'int[]', label: 'Their heap', min: 0, max: 1000000, least: 0, upTo: 100000, most: 6 },
    },
    gives: 'int[]',
    valid: ({ ours, theirs }) => (isHeap(ours) && isHeap(theirs) ? undefined : 'Each list has to be a heap: no number may be smaller than the one directly above it.'),
  },
  same(got, want, { ours, theirs }) {
    if (!Array.isArray(got) || got.length !== ours.length + theirs.length || !got.every(Number.isInteger) || !isHeap(got)) return false
    const a = [...got].sort((x, y) => x - y), b = [...ours, ...theirs].sort((x, y) => x - y)
    return a.every((x, i) => x === b[i])
  },
  examples: [
    { in: { ours: [3, 8, 5, 12], theirs: [1, 6, 4] }, out: [1, 3, 4, 12, 8, 6, 5], why: 'The 1 is on top, and below it stand 3 and 4. Below the 3 hang 12 and 8, below the 4 hang 6 and 5. The sorted list would be right as well.' },
    { in: { ours: [], theirs: [7, 9, 7] }, out: [7, 9, 7], why: 'We have no plants, so their heap is the answer as it is.' },
    { in: { ours: [2, 6], theirs: [2] }, out: [2, 6, 2], why: 'Equal numbers may stand above each other. Both 2s have to be there.' },
  ],
  hidden: [
    { name: 'Two empty lists', in: { ours: [], theirs: [] }, breaks: 'Looking at the top of a heap that has none. The answer is an empty list.' },
    { name: 'One plant each', in: { ours: [5], theirs: [2] }, breaks: 'Leaving our plant on top because it came first. The 2 needs water sooner.', catches: ['Only writes one behind the other', 'Leaves out the last parent'] },
    { name: 'Nothing from them', in: { ours: [0, 4, 1], theirs: [] }, breaks: 'Reading the first number of an empty list. Our heap stays as it is.' },
    { name: 'The thirstiest comes last', in: { ours: [2, 3, 4], theirs: [1] }, breaks: 'Repairing from the top down. The 1 gets one level higher only and never reaches the top.', catches: ['Repairs from the top to the bottom', 'Repairs only the top', 'Only writes one behind the other'] },
    { name: 'The smaller one is on the right', in: { ours: [5, 6, 12], theirs: [1, 2, 9, 3] }, breaks: 'Letting the 12 change places with the 9 because that one is looked at first. Then 9 stands above 3.', catches: ['Swaps with the left one without looking at the right'] },
    { name: 'Not in order from side to side', in: { ours: [1, 9, 2], theirs: [3, 4] }, breaks: 'Merging like two sorted lists. A heap is not sorted, behind the 9 there is a 2.', catches: ['Merges them like two sorted lists'] },
    { name: 'The last parent is wrong', in: { ours: [2, 7], theirs: [1, 3] }, breaks: 'Beginning the repair one place too early. Place 1 holds the 7, and the 3 hangs below it.', catches: ['Leaves out the last parent', 'Repairs only the top'] },
    { name: 'Equal numbers', in: { ours: [4, 4], theirs: [4, 4, 4] }, breaks: 'Keeping each number once. Five plants need water in 4 hours, and all five have to be in the list.', catches: ['Keeps each number once'] },
    { name: 'All of theirs are smaller', in: { ours: [70, 80], theirs: [10, 40, 20, 60, 50, 30] }, breaks: 'Letting a large number sink by one level only. The 70 has to go down two.', catches: ['Repairs only the top', 'Repairs only the places of ours'] },
    { name: 'One plant before a whole heap', in: { ours: [2], theirs: [2, 11, 7, 11, 14, 9] }, breaks: 'Believing that theirs is still a heap. It begins one place later now, and the 9 hangs below an 11.', catches: ['Repairs only the places of ours', 'Only writes one behind the other'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Small mistakes in the order of the repair. With 200,000 numbers every one of them shows.', catches: ['Repairs from the top to the bottom', 'Swaps with the left one without looking at the right', 'Merges them like two sorted lists', 'Keeps each number once'] },
    { name: 'Largest size, theirs all smaller', size: 100000, make: 'worst', breaks: 'Numbers that do not rise far enough. Each of theirs belongs above nearly all of ours.', catches: ['Only writes one behind the other', 'Repairs from the top to the bottom'] },
    { name: 'Largest size, three plants before theirs', size: 100000, make: (r, n) => ({ ours: heaped(r.ints(3, 0, 1000000)), theirs: heaped(r.ints(n, 0, 1000000)) }), breaks: 'Repairing only three places. All numbers of theirs have moved, and thousands of them hang below a larger one.', catches: ['Repairs only the places of ours', 'Repairs only the top', 'Only writes one behind the other'] },
    { name: 'Largest size, one extra plant', size: 100000, make: (r, n) => ({ ours: range(0, n).map((i) => 1 + Math.floor((i * 999999) / n)), theirs: [0] }), breaks: 'A repair that stops too early. The 0 stands at the very end and has to rise through all levels.', catches: ['Repairs from the top to the bottom', 'Repairs only the top', 'Leaves out the last parent'] },
    { name: 'Largest size, all equal', size: 100000, make: (r, n) => ({ ours: Array(n).fill(1000000), theirs: Array(n).fill(1000000) }), want: ({ ours, theirs }) => [...ours, ...theirs], breaks: 'Losing equal numbers. All 200,000 plants need water at the same time.', catches: ['Keeps each number once'] },
  ],
  random(r, n) {
    if (n) return { ours: heaped(r.ints(n, 0, 1000000)), theirs: heaped(r.ints(n, 0, 1000000)) }
    const high = r.pick([6, 20, 99])
    return { ours: heaped(r.ints(r.int(0, 6), 0, high)), theirs: heaped(r.ints(r.int(0, 6), 0, high)) }
  },
  worst: (n) => ({ ours: range(0, n).map((i) => 500001 + Math.floor((i * 499999) / n)), theirs: range(0, n).map((i) => Math.floor((i * 500000) / n)) }),
  approaches: [{ code: { js: `
function joinHeaps(ours, theirs) {
  const heap = [...ours, ...theirs];                     //@ join
  for (let i = (heap.length >> 1) - 1; i >= 0; i--) {    //@ from
    sink(heap, i);
  }
  return heap;                                           //@ end
}

function sink(heap, i) {
  const x = heap[i], n = heap.length;                    //@ sink
  while (2 * i + 1 < n) {                                //@ sink
    let child = 2 * i + 1;                               //@ sink
    if (child + 1 < n && heap[child + 1] < heap[child]) child++;   //@ sink
    if (heap[child] >= x) break;                         //@ sink
    heap[i] = heap[child];                               //@ swap
    i = child;                                           //@ swap
  }
  heap[i] = x;                                           //@ sink
}
` } }],
}
