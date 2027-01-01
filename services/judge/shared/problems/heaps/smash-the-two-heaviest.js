// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  call: {
    name: 'lastBlock',
    takes: { blocks: { type: 'int[]', label: 'Blocks', min: 1, max: 1000000, least: 0, upTo: 20000, most: 10 } },
    gives: 'int',
  },
  examples: [
    { in: { blocks: [6, 8, 7, 1, 9, 6] }, out: 3, why: '9 meets 8 and 1 stays. 7 meets 6 and 1 stays. 6 meets 1, then 5 meets 1, then 4 meets 1. A block of 3 is left.' },
    { in: { blocks: [5, 2, 5, 2] }, out: 0, why: 'The two 5 destroy each other, then the two 2 do the same. The lake is empty.' },
    { in: { blocks: [10, 4, 3] }, out: 3, why: '10 meets 4 and 6 stays. That is still the heaviest, so it also meets 3.' },
  ],
  cases: [
    { name: 'No block at all', in: { blocks: [] } },
    { name: 'One block', in: { blocks: [7] } },
    { name: 'Two of the same weight', in: { blocks: [4, 4] } },
    { name: 'One heavy block and many light ones', in: { blocks: [20, 1, 2, 3, 1] } },
    { name: 'Three of the same weight', in: { blocks: [8, 8, 8] } },
    { name: 'A fairer split would leave less', in: { blocks: [4, 4, 5, 6, 7] } },
    { name: 'One, two and three digits', in: { blocks: [9, 100, 30, 8] } },
    { name: 'As heavy as possible', in: { blocks: [1000000, 1, 1000000, 999999] } },
  ],
  large: [1000, 20000],
  random: (r, n = r.int(0, 10)) => ({ blocks: r.ints(n, 1, n > 10 ? 1000000 : r.pick([6, 14, 40])) }),
  worst: (n) => ({ blocks: range(0, n).map((i) => 500000 + ((i * 7919) % 400009)) }),
  approaches: [{ code: { js: `
function lastBlock(blocks) {
  const heap = [];
  for (const weight of blocks) push(heap, weight);    //@ fill
  while (heap.length > 1) {
    const heavy = pop(heap);                          //@ take
    const light = pop(heap);                          //@ take
    if (heavy > light) push(heap, heavy - light);     //@ put rest
  }
  return heap.length ? heap[0] : 0;                   //@ end
}

function push(heap, x) {
  let i = heap.push(x) - 1;
  while (i > 0 && heap[i] > heap[(i - 1) >> 1]) {
    const up = (i - 1) >> 1;
    [heap[i], heap[up]] = [heap[up], heap[i]];
    i = up;
  }
}

function pop(heap) {
  const top = heap[0], last = heap.pop();
  if (!heap.length) return top;
  heap[0] = last;
  let i = 0;
  while (true) {
    let child = 2 * i + 1;
    if (child + 1 < heap.length && heap[child + 1] > heap[child]) child++;
    if (child >= heap.length || heap[child] <= heap[i]) return top;
    [heap[i], heap[child]] = [heap[child], heap[i]];
    i = child;
  }
}
` } }],
}
