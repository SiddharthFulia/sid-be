// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['design'],
  call: {
    kind: 'class',
    name: 'MinHeap',
    takes: { calls: { type: 'calls', label: 'Calls, one after the other', min: -1000000000, max: 1000000000, least: 1, upTo: 50000, most: 14 } },
    does: { add: { takes: { x: 'int' } }, take: { gives: 'int' } },
    valid({ calls }) {
      let size = 0
      for (const [verb] of calls) {
        if (verb === 'take' && !size) return 'There is a take while the store is empty.'
        size += verb === 'add' ? 1 : -1
      }
    },
  },
  examples: [
    {
      in: { calls: [['add', 6], ['add', 9], ['add', 4], ['add', 7], ['add', 2], ['take'], ['take'], ['add', 3], ['take'], ['take']] },
      out: [null, null, null, null, null, 2, 4, null, 3, 6],
      why: 'The first two calls of take give 2 and 4. Then 3 comes in and is the smallest at once. After it, 6 is the smallest of what is left. An add returns nothing.',
    },
    { in: { calls: [['add', 5], ['add', 5], ['take'], ['take']] }, out: [null, null, 5, 5], why: 'Two equal numbers are two numbers. Each can be taken once.' },
    { in: { calls: [['add', 1], ['take'], ['add', 8], ['add', -2], ['take']] }, out: [null, 1, null, null, -2], why: 'The store was empty in between. It starts again with 8, and -2 is smaller than 8.' },
  ],
  cases: [
    { name: 'One number', in: { calls: [['add', 5], ['take']] } },
    { name: 'Falling numbers', in: { calls: [['add', 5], ['add', 4], ['add', 3], ['add', 2], ['add', 1], ['take'], ['take'], ['take'], ['take'], ['take']] } },
    { name: 'Rising numbers', in: { calls: [['add', 1], ['add', 2], ['add', 3], ['add', 4], ['add', 5], ['take'], ['take'], ['take'], ['take'], ['take']] } },
    { name: 'The smaller one is on the right', in: { calls: [['add', 1], ['add', 7], ['add', 3], ['add', 9], ['take'], ['take'], ['take'], ['take']] } },
    { name: 'All the same', in: { calls: [['add', 4], ['add', 4], ['add', 4], ['take'], ['take'], ['take']] } },
    { name: 'Emptied and filled again', in: { calls: [['add', 3], ['add', 1], ['take'], ['take'], ['add', 8], ['add', 2], ['take'], ['take']] } },
    { name: 'Smallest and largest numbers', in: { calls: [['add', 1000000000], ['add', -1000000000], ['add', 0], ['take'], ['take'], ['take']] } },
    { name: 'A single call', in: { calls: [['add', 0]] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 14)) {
    let size = 0
    const far = Math.min(1000000000, Math.max(12, 5 * n))
    return { calls: r.list(n, (i) => { const verb = size && (r.chance(0.35) || n - i <= size) ? 'take' : 'add'; size += verb === 'add' ? 1 : -1; return verb === 'add' ? [verb, r.int(-3, far)] : [verb] }) }
  },
  worst: (n) => ({ calls: Array.from({ length: n }, (_, i) => (i < n / 2 ? ['add', i] : ['take'])) }),
  approaches: [{ code: { js: `
class MinHeap {
  constructor() {
    this.heap = [];
  }
  add(x) {
    const heap = this.heap;
    heap.push(x);                                          //@ add
    let i = heap.length - 1;                               //@ add
    while (i > 0 && heap[i] < heap[(i - 1) >> 1]) {        //@ rise
      const up = (i - 1) >> 1;                             //@ rise
      [heap[i], heap[up]] = [heap[up], heap[i]];           //@ rise
      i = up;                                              //@ rise
    }
  }
  take() {
    const heap = this.heap;
    const top = heap[0];                                   //@ top
    const last = heap.pop();                               //@ top
    if (heap.length === 0) return top;                     //@ top gone
    heap[0] = last;                                        //@ fill
    let i = 0;
    while (true) {
      let child = 2 * i + 1;                               //@ smaller
      if (child + 1 < heap.length && heap[child + 1] < heap[child]) {   //@ smaller
        child++;                                           //@ second
      }
      if (child >= heap.length || heap[child] >= heap[i]) return top;   //@ stay
      [heap[i], heap[child]] = [heap[child], heap[i]];     //@ sink
      i = child;                                           //@ sink
    }
  }
}
` } }],
}
