// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['heaps'],
  call: {
    name: 'shortestPath',
    takes: {
      n: { type: 'int', label: 'Towns', min: 1, max: 10000, most: 8 },
      roads: { type: 'int[][]', label: 'Roads', min: 0, max: 100000, least: 0, upTo: 20000, most: 13 },
      start: { type: 'int', label: 'Start', min: 0, max: 9999 },
      goal: { type: 'int', label: 'Goal', min: 0, max: 9999 },
    },
    gives: 'int',
    valid({ n, roads, start, goal }) {
      if (roads.some((r) => r.length !== 3)) return 'Each road needs two towns and a length, such as [0, 1, 5].'
      const far = [start, goal, ...roads.flatMap((r) => r.slice(0, 2))].find((x) => x >= n)
      if (far !== undefined) return `There is no town ${far}. With ${n} towns the last one is ${n - 1}.`
    },
  },
  examples: [
    { in: { n: 6, roads: [[0, 1, 7], [0, 2, 3], [1, 2, 2], [1, 3, 4], [2, 4, 8], [3, 4, 1], [3, 5, 6], [4, 5, 3]], start: 0, goal: 5 }, out: 13, why: 'The way 0, 2, 1, 3, 4, 5 has the length 3 + 2 + 4 + 1 + 3 = 13. The way with fewer roads, 0, 2, 4, 5, takes 14.' },
    { in: { n: 4, roads: [[0, 1, 2], [2, 3, 1]], start: 0, goal: 3 }, out: -1, why: 'From 0 only town 1 can be reached.' },
    { in: { n: 3, roads: [[0, 1, 5], [0, 2, 1], [2, 1, 1]], start: 1, goal: 1 }, out: 0, why: 'You are there already.' },
  ],
  cases: [
    { name: 'One town', in: { n: 1, roads: [], start: 0, goal: 0 } },
    { name: 'No roads', in: { n: 3, roads: [], start: 0, goal: 2 } },
    { name: 'Two roads between the same towns', in: { n: 2, roads: [[0, 1, 9], [1, 0, 4]], start: 0, goal: 1 } },
    { name: 'Roads of length 0', in: { n: 4, roads: [[0, 1, 0], [1, 2, 0], [2, 3, 0], [0, 3, 1]], start: 0, goal: 3 } },
    { name: 'Longest roads', in: { n: 3, roads: [[0, 1, 100000], [1, 2, 100000]], start: 2, goal: 0 } },
    { name: 'A better way found late', in: { n: 5, roads: [[0, 4, 50], [0, 1, 10], [1, 2, 10], [2, 3, 10], [3, 4, 10]], start: 0, goal: 4 } },
  ],
  large: [500, 10000],
  random(r, n = r.int(1, 7)) {
    if (n > 7) return { n, roads: r.list(2 * n, () => [r.int(0, n - 1), r.int(0, n - 1), r.int(0, 1000)]), start: 0, goal: n - 1 }
    const roads = []
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (roads.length < 11 && r.chance(0.5)) roads.push([a, b, r.int(0, 20)])
    return { n, roads, start: r.int(0, n - 1), goal: r.int(0, n - 1) }
  },
  worst: (n) => ({ n, roads: Array.from({ length: 2 * n }, (_, i) => (i < n - 1 ? [n - 2 - i, n - 1 - i, 1] : [(i * 17) % n, (i * 29 + 5) % n, 3 * n])), start: 0, goal: n - 1 }),
  approaches: [{ code: { js: `
function shortestPath(n, roads, start, goal) {
  const near = Array.from({ length: n }, () => []);
  for (const [a, b, length] of roads) {
    near[a].push([b, length]);
    near[b].push([a, length]);
  }

  const distance = Array(n).fill(Infinity);          //@ begin
  distance[start] = 0;                               //@ begin
  const waiting = [[0, start]];                      //@ begin
  while (waiting.length > 0) {
    const [d, town] = takeSmallest(waiting);         //@ take
    if (town === goal) return d;                     //@ goal
    if (d > distance[town]) continue;                //@ old
    for (const [other, length] of near[town]) {      //@ take
      if (d + length < distance[other]) {            //@ take
        distance[other] = d + length;                //@ nearer
        add(waiting, [d + length, other]);           //@ nearer
      }
    }
  }
  return -1;                                         //@ none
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
