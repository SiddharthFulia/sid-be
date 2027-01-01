// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['two-pointers', 'sliding-window'],
  call: {
    name: 'shortestExposure',
    takes: { flashes: { type: 'int[][]', label: 'Flashes of each light', min: 0, max: 1000000, least: 1, upTo: 1000, most: 4 } },
    gives: 'int[]',
    valid({ flashes }) {
      const empty = flashes.findIndex((times) => !times.length), mixed = flashes.findIndex((times) => times.some((t, i) => i && t < times[i - 1]))
      if (empty >= 0) return `Light ${empty} never flashes, so no photo can catch it.`
      if (mixed >= 0) return `The flashes of light ${mixed} have to be in rising order.`
      if (flashes.reduce((n, times) => n + times.length, 0) > 50000) return 'All lights together have at most 50,000 flashes.'
      return undefined
    },
  },
  examples: [
    { in: { flashes: [[10, 25, 27], [6, 9, 28, 47], [1, 22, 48]] }, out: [22, 28], why: 'Between 22 and 28 light 2 flashes at 22, light 0 at 25 and 27, and light 1 at 28. No shorter time catches all three.' },
    { in: { flashes: [[10], [5, 17], [18]] }, out: [10, 18], why: 'The flash of light 1 at 5 is nearer to 10 than the one at 17. But 17 lies in between anyway, because light 2 only comes at 18.' },
    { in: { flashes: [[3, 8], [5, 10]] }, out: [3, 5], why: 'From 3 to 5 and from 8 to 10 it takes 2 seconds each. The earlier one counts.' },
  ],
  cases: [
    { name: 'One light, one flash', in: { flashes: [[7]] } },
    { name: 'Only one light', in: { flashes: [[4, 9, 30]] } },
    { name: 'All in the same second', in: { flashes: [[2, 15], [15, 20], [9, 15]] } },
    { name: 'One flash each', in: { flashes: [[40], [12], [33]] } },
    { name: 'The best one is the last', in: { flashes: [[1, 20, 50], [8, 35, 52], [15, 40, 53]] } },
    { name: 'One light falls silent early', in: { flashes: [[3], [9, 20, 21], [14, 22, 23]] } },
    { name: 'The last flash of a light is needed', in: { flashes: [[1, 30], [12, 31, 60], [18, 33, 61]] } },
    { name: 'The nearest flash is on the wrong side', in: { flashes: [[20, 20, 50], [16, 26], [30]] } },
    { name: 'Equally short, one after another', in: { flashes: [[1, 4, 7], [2, 5, 8], [3, 6, 9]] } },
    { name: 'First and last second', in: { flashes: [[0, 1000000], [500000]] } },
  ],
  large: [1000, 50000],
  random(r, n) {
    if (!n) return { flashes: r.list(r.int(1, 4), () => r.ints(r.int(1, 5), 0, 40).sort((a, b) => a - b)) }
    const k = Math.min(n, Math.max(2, Math.floor(n / 50)))
    return { flashes: r.list(k, (i) => r.ints(Math.floor(n / k) + (i < n % k ? 1 : 0), 0, 1000000).sort((a, b) => a - b)) }
  },
  worst(n) { const k = Math.min(n, Math.max(2, Math.floor(n / 50))); return { flashes: range(0, k).map((i) => range(0, Math.ceil((n - i) / k)).map((j) => j * k + i)) } },
  approaches: [{ code: { js: `
function shortestExposure(flashes) {
  const heap = flashes.map((times, light) => [times[0], light, 0]);    //@ start
  heap.sort((a, b) => a[0] - b[0]);   // a sorted list is a heap       //@ start
  let largest = heap[heap.length - 1][0], best = null;           //@ start
  while (true) {
    const [smallest, light, place] = heap[0];                    //@ look
    if (best === null || largest - smallest < best[1] - best[0]) {     //@ look
      best = [smallest, largest];                                //@ better
    }
    if (place + 1 === flashes[light].length) return best;        //@ stop
    const next = flashes[light][place + 1];
    if (next > largest) largest = next;                          //@ largest
    heap[0] = [next, light, place + 1];                          //@ move
    sink(heap);                                                  //@ move
  }
}

// The top has changed: let it sink to its place
function sink(heap) {
  let i = 0;
  while (true) {
    let child = 2 * i + 1;
    if (child + 1 < heap.length && heap[child + 1][0] < heap[child][0]) child++;
    if (child >= heap.length || heap[child][0] >= heap[i][0]) return;
    [heap[i], heap[child]] = [heap[child], heap[i]];
    i = child;
  }
}
` } }],
}
