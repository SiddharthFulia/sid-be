// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['offline-methods'],
  call: {
    name: 'mostMoney',
    takes: { repairs: { type: 'int[][]', label: 'Repairs, last day and pay', min: 1, max: 1000000, least: 0, upTo: 50000, most: 7 } },
    gives: 'int',
    valid({ repairs }) {
      const odd = repairs.find((x) => x.length !== 2)
      if (odd) return `[${odd.join(', ')}] is no repair. Write the last day and the pay.`
      const dear = repairs.find((x) => x[1] > 10000)
      if (dear) return `Nobody pays ${dear[1]}. The pay goes up to 10,000.`
    },
  },
  examples: [
    { in: { repairs: [[4, 9], [2, 2], [4, 8], [2, 6], [5, 7], [5, 4], [4, 5]] }, out: 35, why: 'Five days are enough for 5, 6, 8, 9 and 7, in this order. The repairs for 2 and 4 are left out.' },
    { in: { repairs: [[1, 5], [1, 9], [3, 2]] }, out: 11, why: 'Only one bicycle can be ready by day 1, so take the 9. The 2 has time until day 3.' },
    { in: { repairs: [[3, 4], [1, 6], [2, 5]] }, out: 15, why: 'There is time for all three: 6 on day 1, 5 on day 2 and 4 on day 3.' },
  ],
  cases: [
    { name: 'No repairs', in: { repairs: [] } },
    { name: 'One repair', in: { repairs: [[3, 8]] } },
    { name: 'All by the first day', in: { repairs: [[1, 4], [1, 7], [1, 6]] } },
    { name: 'All the same', in: { repairs: [[2, 3], [2, 3], [2, 3], [2, 3]] } },
    { name: 'The best one can wait', in: { repairs: [[2, 9], [1, 8]] } },
    { name: 'A small one has to go again', in: { repairs: [[1, 1], [2, 5], [2, 6], [3, 4]] } },
    { name: 'Days on which nothing is left to do', in: { repairs: [[1, 3], [1, 2], [6, 5], [6, 4]] } },
    { name: 'Two have to go, one after the other', in: { repairs: [[3, 3], [3, 9], [3, 7], [6, 4], [2, 1], [2, 5]] } },
    { name: 'Far more days than repairs', in: { repairs: [[1000000, 10000], [1000000, 1], [1, 10000]] } },
  ],
  large: [1000, 50000],
  random: (r, n = null) => ({ repairs: r.list(n ?? r.int(1, 7), () => [r.int(1, n ? n : 6), r.int(1, n ? 10000 : 9)]) }),
  worst: (n) => ({ repairs: Array.from({ length: n }, (_, i) => [n, 1 + ((i * 7919) % 10000)]) }),
  approaches: [{ code: { js: `
function mostMoney(repairs) {
  const sorted = [...repairs].sort((a, b) => a[0] - b[0]);   //@ sort
  const heap = [];
  let total = 0;
  for (const [last, pay] of sorted) {
    push(heap, pay);                                         //@ add
    total += pay;                                            //@ add
    if (heap.length > last) total -= pop(heap);              //@ drop
  }
  return total;                                              //@ end
}

function push(heap, x) {
  let i = heap.push(x) - 1;
  while (i > 0 && heap[i] < heap[(i - 1) >> 1]) {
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
    if (child + 1 < heap.length && heap[child + 1] < heap[child]) child++;
    if (child >= heap.length || heap[child] >= heap[i]) return top;
    [heap[i], heap[child]] = [heap[child], heap[i]];
    i = child;
  }
}
` } }],
}
