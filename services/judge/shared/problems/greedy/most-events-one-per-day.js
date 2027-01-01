// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['heaps'],
  call: {
    name: 'mostVisits',
    takes: { shows: { type: 'int[][]', label: 'Exhibitions', min: 1, max: 100000, least: 1, upTo: 20000, most: 8 } },
    gives: 'int',
    valid({ shows }) {
      const odd = shows.find((x) => x.length !== 2 || x[0] > x[1])
      if (odd) return `[${odd.join(', ')}] is no exhibition. Write two days, the first one and the last one.`
    },
  },
  examples: [
    { in: { shows: [[1, 2], [4, 7], [1, 4], [1, 1], [2, 3], [7, 7], [3, 3]] }, out: 6, why: 'All but one. On day 6 there is nothing left to see, but on days 1 to 3 there is too much.' },
    { in: { shows: [[1, 2], [1, 2], [1, 2]] }, out: 2, why: 'Three exhibitions, but only two days.' },
    { in: { shows: [[2, 5], [2, 2], [4, 4]] }, out: 3, why: 'On day 2 see the one that closes that evening. The first one has time until day 5.' },
  ],
  cases: [
    { name: 'One exhibition, one day', in: { shows: [[3, 3]] } },
    { name: 'All on the same day', in: { shows: [[2, 2], [2, 2], [2, 2]] } },
    { name: 'One after the other', in: { shows: [[1, 1], [2, 2], [3, 3], [4, 4]] } },
    { name: 'All open early, closing one by one', in: { shows: [[1, 4], [1, 1], [1, 3], [1, 2]] } },
    { name: 'A long break', in: { shows: [[1, 2], [90, 95], [1, 2], [90, 90]] } },
    { name: 'A long one that opened first', in: { shows: [[1, 5], [2, 2], [3, 3], [1, 1], [4, 4]] } },
    { name: 'Short ones that can wait', in: { shows: [[1, 3], [2, 4], [2, 3], [1, 3], [3, 4]] } },
    { name: 'Enough days for all, in the right order', in: { shows: [[7, 7], [7, 8], [6, 6], [6, 9], [7, 10]] } },
    { name: 'Two gone in one night', in: { shows: [[1, 2], [1, 2], [1, 2], [1, 2], [2, 6]] } },
    { name: 'The first and the last day there is', in: { shows: [[1, 100000], [100000, 100000], [99999, 100000]] } },
  ],
  large: [1000, 20000],
  random(r, n = null) {
    if (n) return { shows: r.list(n, () => { const a = r.int(1, n); return [a, Math.min(100000, a + (r.chance(0.5) ? r.int(0, 5) : r.int(0, 500)))] }) }
    return { shows: r.list(r.int(4, 8), () => { const a = r.int(1, 7); return [a, a + r.pick([0, 0, 1, 1, 2, 3, 5])] }) }
  },
  worst: (n) => ({ shows: Array.from({ length: n }, (_, i) => [1, 1 + ((i * 7919) % n)]) }),
  approaches: [{ code: { js: `
function mostVisits(shows) {
  const sorted = [...shows].sort((a, b) => a[0] - b[0]);     //@ sort
  const heap = [];
  let visits = 0, i = 0, day = 0;
  while (i < sorted.length || heap.length) {
    if (!heap.length) day = sorted[i][0];                    //@ jump
    while (i < sorted.length && sorted[i][0] <= day) {       //@ open
      push(heap, sorted[i++][1]);                            //@ open
    }
    while (heap.length && heap[0] < day) pop(heap);          //@ drop
    if (heap.length) {
      pop(heap);                                             //@ visit
      visits++;                                              //@ visit
      day++;                                                 //@ visit
    }
  }
  return visits;                                             //@ end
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
