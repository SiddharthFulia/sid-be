// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const places = (n) => `${n} ${n === 1 ? 'place' : 'places'}`
const rightPlaces = (nums) => { const to = []; range(0, nums.length).sort((a, b) => nums[a] - nums[b] || a - b).forEach((from, place) => { to[from] = place }); return to }
export default {
  level: 'easy',
  sections: ['sorting'],
  call: {
    name: 'putInOrder',
    takes: {
      tickets: { type: 'int[]', label: 'Tickets', min: 1, max: 1000000, least: 1, upTo: 50000, most: 10 },
      k: { type: 'int', label: 'Places away, k', min: 0, max: 1000, most: 6 },
    },
    gives: 'int[]',
    valid({ tickets, k }) {
      const to = rightPlaces(tickets), i = to.findIndex((p, from) => Math.abs(p - from) > k)
      return i < 0 ? undefined : `${tickets[i]} stands at place ${i} and belongs at place ${to[i]}. That is more than ${places(k)} away.`
    },
  },
  examples: [
    { in: { tickets: [12, 10, 15, 11, 17, 14, 16], k: 2 }, out: [10, 11, 12, 14, 15, 16, 17], why: 'The person with 11 stands at place 3 and belongs at place 1. Two places away is as far as it gets here.' },
    { in: { tickets: [3, 2, 1, 6, 5, 4], k: 2 }, out: [1, 2, 3, 4, 5, 6], why: 'Swapping 3 with 2 and then 3 with 1 is not enough. Even then 2 stands before 1.' },
    { in: { tickets: [8, 9, 9, 40], k: 0 }, out: [8, 9, 9, 40], why: 'With k = 0 everybody stands right already. Two people share the ticket 9.' },
  ],
  cases: [
    { name: 'One person', in: { tickets: [5], k: 0 } },
    { name: 'Everybody stands right', in: { tickets: [2, 4, 6, 8, 10], k: 3 } },
    { name: 'k is larger than the row', in: { tickets: [3, 1, 2], k: 6 } },
    { name: 'The first belongs k places back', in: { tickets: [9, 1, 2, 3, 12], k: 3 } },
    { name: 'The last belongs k places forward', in: { tickets: [2, 5, 6, 7, 1], k: 4 } },
    { name: 'Neighbours have swapped', in: { tickets: [2, 1, 4, 3, 6, 5], k: 1 } },
    { name: 'Two and three digits', in: { tickets: [9, 100, 10, 101, 20], k: 2 } },
    { name: 'All with the same ticket', in: { tickets: [7, 7, 7, 7], k: 2 } },
    { name: 'Families, and four people inside', in: { tickets: [5, 1, 5, 3, 8, 8, 8], k: 3 } },
    { name: 'Smallest and largest tickets', in: { tickets: [1000000, 1, 1000000], k: 1 } },
  ],
  large: [1000, 50000],
  random(r, n) {
    const size = n ?? r.int(1, 10), k = n ? Math.min(1000, n >> 1) : r.int(0, 4), high = n ? 1000000 : r.pick([9, 30, 120])
    const sorted = r.ints(size, 1, high).sort((a, b) => a - b), key = sorted.map((_, i) => i + r.int(0, k))
    return { tickets: range(0, size).sort((a, b) => key[a] - key[b] || b - a).map((i) => sorted[i]), k }
  },
  worst(n) {
    const k = Math.min(1000, n - 1), size = k + 1
    return { tickets: range(0, n).map((i) => { const from = i - (i % size), to = Math.min(n, from + size); return from + to - i }), k }
  },
  approaches: [{ code: { js: `
function putInOrder(tickets, k) {
  const heap = tickets.slice(0, k + 1).sort((a, b) => a - b);   // sorted is a heap   //@ fill
  const out = [];
  for (let next = k + 1; next < tickets.length; next++) {
    out.push(heap[0]);                              //@ out
    heap[0] = tickets[next];                        //@ swap
    sink(heap);                                     //@ swap
  }
  while (heap.length > 0) {                         //@ rest
    out.push(heap[0]);                              //@ rest
    const last = heap.pop();                        //@ rest
    if (heap.length > 0) {
      heap[0] = last;
      sink(heap);
    }
  }
  return out;                                       //@ end
}

// The top is new: it changes places with the smaller one below, until it fits
function sink(heap) {
  let i = 0;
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
