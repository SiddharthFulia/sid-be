// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const places = (n) => Array.from({ length: n }, (_, i) => i)
export default {
  level: 'medium',
  call: {
    name: 'wayToBread',
    takes: {
      n: { type: 'int', label: 'Villages', min: 1, max: 10000, most: 8 },
      roads: { type: 'int[][]', label: 'Roads (from, to, km)', min: 0, max: 9999, least: 0, upTo: 20000, most: 11 },
      bakeries: { type: 'int[]', label: 'Villages with a bakery', min: 0, max: 9999, least: 1, upTo: 1000, most: 8 },
    },
    gives: 'int[]',
    valid({ n, roads, bakeries }) {
      for (const road of roads) {
        if (road.length !== 3) return 'Each road needs two villages and a length, such as [0, 3, 7].'
        const [a, b, km] = road
        if (a >= n || b >= n) return `There is no village ${Math.max(a, b)}. With ${n} villages the last one is ${n - 1}.`
        if (a === b) return `A road leads from village ${a} to itself.`
        if (km < 1 || km > 1000) return 'Each road is 1 to 1,000 km long.'
      }
      if (bakeries.some((x) => x >= n)) return `Bakeries: there are only the villages 0 to ${n - 1}.`
      if (new Set(bakeries).size < bakeries.length) return 'Each bakery is named only once.'
    },
  },
  examples: [
    { in: { n: 8, roads: [[0, 1, 4], [1, 2, 3], [2, 3, 2], [4, 5, 1], [5, 6, 8], [6, 7, 3], [0, 4, 2], [1, 5, 9], [2, 6, 5], [3, 7, 1]], bakeries: [1, 6] }, out: [4, 0, 3, 4, 6, 7, 0, 3], why: 'Village 5 has a road to each bakery, of 9 and 8 km. But over 4 and 0 it is only 1 + 2 + 4 = 7 km to the one in 1.' },
    { in: { n: 5, roads: [[0, 1, 2], [3, 4, 6]], bakeries: [1] }, out: [2, 0, -1, -1, -1], why: 'No road leads from 2, 3 or 4 to the only bakery.' },
    { in: { n: 3, roads: [[0, 1, 5], [1, 2, 5]], bakeries: [2, 0, 1] }, out: [0, 0, 0], why: 'Every village has its own bakery, so nobody has to go anywhere.' },
  ],
  cases: [
    { name: 'One village', in: { n: 1, roads: [], bakeries: [0] } },
    { name: 'A single bakery', in: { n: 5, roads: [[0, 1, 2], [1, 2, 2], [0, 2, 5], [2, 3, 1], [3, 4, 1000]], bakeries: [0] } },
    { name: 'A better way turns up later', in: { n: 6, roads: [[0, 3, 9], [0, 1, 2], [1, 3, 4], [5, 4, 1], [4, 3, 4], [2, 3, 1]], bakeries: [0, 5] } },
    { name: 'A long street with two bakeries', in: { n: 7, roads: [[0, 1, 1], [1, 2, 1], [2, 3, 1], [3, 4, 1], [4, 5, 1], [5, 6, 1]], bakeries: [6, 0] } },
    { name: 'The bakery listed last is the nearest', in: { n: 6, roads: [[0, 1, 7], [1, 2, 7], [2, 3, 2], [3, 4, 2], [4, 5, 9]], bakeries: [0, 5, 3] } },
    { name: 'Two valleys, one without a bakery', in: { n: 7, roads: [[0, 1, 3], [1, 2, 3], [3, 4, 2], [4, 5, 2], [5, 6, 2], [6, 3, 1]], bakeries: [4, 6] } },
    { name: 'Two roads between the same villages', in: { n: 3, roads: [[0, 1, 6], [1, 0, 4], [1, 2, 3], [2, 1, 5]], bakeries: [0] } },
  ],
  large: [300, 10000],
  random(r, n = r.int(2, 8)) {
    const roads = [], big = n > 8
    if (big) { for (let i = 1; i < n; i++) if (i % 997) roads.push([i, r.int(Math.max(0, i - 30), i - 1), r.int(1, 1000)]); while (roads.length < 2 * n) { const a = r.int(0, n - 2); roads.push([a, Math.min(n - 1, a + r.int(1, 60)), r.int(1, 1000)]) } }
    // On a small map at most one road between the same villages, so that it can be drawn
    else for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (roads.length < 11 && r.chance(0.45)) roads.push(r.chance(0.5) ? [a, b, r.int(1, 9)] : [b, a, r.int(1, 9)])
    return { n, roads: r.shuffle(roads), bakeries: r.shuffle(places(n)).slice(0, n === 10000 ? 1000 : big ? 9 : r.int(1, Math.min(3, n))) }
  },
  worst(n) {
    const roads = [], bakeries = [], long = 480
    for (let i = n - 1; i > 0; i--) if (i % long) roads.push([i - 1, i, 1 + (i % 7)])
    for (let i = 0; i < n; i += long) { bakeries.push(i); if (i + 2 * long <= n) roads.push([i + long - 1, i + 2 * long - 1, 500]) }
    for (let i = 0; n > 13 && roads.length < 2 * n; i = (i + 1) % n) if ((i + 13) < n) roads.push([i, i + 13, 1000]); else i = -1
    return { n, roads, bakeries }
  },
  approaches: [{ code: { js: `
function wayToBread(n, roads, bakeries) {
  const near = Array.from({ length: n }, () => []);
  for (const [a, b, km] of roads) {
    near[a].push([b, km]);
    near[b].push([a, km]);
  }

  const best = Array(n).fill(Infinity);              //@ begin
  const waiting = [];                                //@ begin
  for (const bakery of bakeries) {                   //@ begin
    best[bakery] = 0;                                //@ begin
    add(waiting, [0, bakery]);                       //@ begin
  }
  while (waiting.length > 0) {
    const [d, village] = takeSmallest(waiting);      //@ take
    if (d > best[village]) continue;                 //@ old
    for (const [other, km] of near[village]) {       //@ take
      if (d + km < best[other]) {                    //@ take
        best[other] = d + km;                        //@ better
        add(waiting, [d + km, other]);               //@ better
      }
    }
  }
  return best.map((x) => (x === Infinity ? -1 : x)); //@ end
}

// JavaScript has no heap of its own, so here is a small one.
function add(heap, item) {
  let i = heap.push(item) - 1;
  while (i > 0) {
    const parent = (i - 1) >> 1;
    if (heap[parent][0] <= heap[i][0]) break;
    [heap[parent], heap[i]] = [heap[i], heap[parent]];
    i = parent;
  }
}

function takeSmallest(heap) {
  const top = heap[0], last = heap.pop();
  if (heap.length === 0) return top;
  heap[0] = last;
  for (let i = 0; ;) {
    let child = 2 * i + 1;
    if (child + 1 < heap.length && heap[child + 1][0] < heap[child][0]) child++;
    if (child >= heap.length || heap[i][0] <= heap[child][0]) return top;
    [heap[i], heap[child]] = [heap[child], heap[i]];
    i = child;
  }
}
` } }],
}
