// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'fewestTurnedAway',
    takes: {
      trips: { type: 'int[][]', label: 'Trips', min: 0, max: 1000000, least: 0, upTo: 20000, most: 8 },
      seats: { type: 'int', label: 'Seats', min: 1, max: 1000, most: 4 },
    },
    gives: 'int',
    valid({ trips }) {
      const odd = trips.find((x) => x.length !== 2 || x[0] >= x[1])
      if (odd) return `[${odd.join(', ')}] is no trip. Write two stops, the smaller one first.`
    },
  },
  examples: [
    { in: { trips: [[3, 7], [2, 4], [8, 9], [6, 10], [5, 9], [1, 6], [7, 8]], seats: 2 }, out: 2, why: 'Without 3 to 7 and without 6 to 10 there are never more than two people on the bus. Turning away only one of the seven is not enough.' },
    { in: { trips: [[0, 5], [2, 8], [4, 9], [5, 7]], seats: 2 }, out: 1, why: 'Between 4 and 5 three people want to ride. If 2 to 8 or 4 to 9 stays at home, all others have a seat.' },
    { in: { trips: [[1, 4], [4, 6], [0, 1]], seats: 1 }, out: 0, why: 'They follow each other. At stop 4 the seat is free just in time.' },
  ],
  cases: [
    { name: 'No bookings', in: { trips: [], seats: 3 } },
    { name: 'One passenger', in: { trips: [[2, 9]], seats: 1 } },
    { name: 'More seats than people', in: { trips: [[0, 9], [1, 8], [2, 7]], seats: 4 } },
    { name: 'All ride together', in: { trips: [[1, 5], [1, 5], [1, 5], [1, 5]], seats: 2 } },
    { name: 'One long trip across many short ones', in: { trips: [[0, 12], [1, 3], [3, 5], [6, 8], [9, 11]], seats: 1 } },
    { name: 'Long on board, but almost there', in: { trips: [[0, 5], [4, 8], [5, 7], [7, 9]], seats: 1 } },
    { name: 'A seat gets free at the same stop', in: { trips: [[0, 3], [1, 3], [3, 6], [3, 7]], seats: 2 } },
    { name: 'Two busy stretches', in: { trips: [[0, 2], [0, 3], [1, 4], [6, 8], [6, 9], [7, 10]], seats: 2 } },
    { name: 'The next one to go is no neighbour', in: { trips: [[3, 9], [3, 4], [5, 6], [8, 10], [2, 7], [5, 9], [0, 2], [3, 5]], seats: 2 } },
    { name: 'The largest stops', in: { trips: [[0, 1000000], [999999, 1000000], [0, 1]], seats: 1000 } },
  ],
  large: [1000, 20000],
  random(r, n = null) {
    if (n) return { trips: r.list(n, () => { const a = r.int(0, n); return [a, a + r.int(1, 400)] }), seats: Math.min(1000, Math.max(1, r.int(n >> 8, n >> 6))) }
    return { trips: r.list(r.int(2, 8), () => { const a = r.int(0, 8); return [a, a + r.int(1, 6)] }), seats: r.int(1, 3) }
  },
  worst: (n) => ({ trips: Array.from({ length: n }, (_, i) => { const k = (i * 7919) % n; return [k, 2 * n - k] }), seats: Math.min(1000, n) }),
  approaches: [{ code: { js: `
function fewestTurnedAway(trips, seats) {
  const byStart = trips.map((_, p) => p).sort((a, b) => trips[a][0] - trips[b][0]);   //@ sort
  const byEnd = trips.map((_, p) => p).sort((a, b) => trips[a][1] - trips[b][1]);     //@ sort
  const sentHome = new Array(trips.length).fill(false), heap = [];
  let aboard = 0, away = 0, e = 0;
  for (const p of byStart) {
    while (trips[byEnd[e]][1] <= trips[p][0]) {              //@ on
      if (!sentHome[byEnd[e]]) aboard--;                     //@ off
      e++;
    }
    push(heap, [trips[p][1], p]);                            //@ on
    aboard++;                                                //@ on
    if (aboard > seats) {                                    //@ away
      sentHome[pop(heap)[1]] = true;                         //@ away
      aboard--;                                              //@ away
      away++;                                                //@ away
    }
  }
  return away;                                               //@ end
}

function push(heap, x) {
  let i = heap.push(x) - 1;
  while (i > 0 && heap[i][0] > heap[(i - 1) >> 1][0]) {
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
    if (child + 1 < heap.length && heap[child + 1][0] > heap[child][0]) child++;
    if (child >= heap.length || heap[child][0] <= heap[i][0]) return top;
    [heap[i], heap[child]] = [heap[child], heap[i]];
    i = child;
  }
}
` } }],
}
