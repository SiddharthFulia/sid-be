// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
export default {
  level: 'hard',
  sections: ['heaps'],
  call: {
    name: 'secondShortest',
    takes: {
      n: { type: 'int', label: 'Towns', min: 2, max: 10000, most: 7 },
      roads: { type: 'int[][]', label: 'Roads (a, b, length)', min: 0, max: 100000, least: 0, upTo: 20000, most: 10 },
    },
    gives: 'int',
    valid({ n, roads }) {
      for (const r of roads) {
        if (r.length !== 3) return 'Each road needs two towns and a length, such as [0, 1, 5].'
        if (r[0] >= n || r[1] >= n) return `There is no town ${Math.max(r[0], r[1])}. With ${n} towns the last one is ${n - 1}.`
        if (r[0] === r[1]) return `A road leads from town ${r[0]} to itself.`
        if (r[2] < 1) return 'A road has a length of at least 1.'
      }
    },
  },
  examples: [
    { in: { n: 6, roads: [[0, 1, 2], [0, 2, 3], [1, 3, 4], [2, 3, 3], [3, 4, 2], [3, 5, 4], [4, 5, 3], [2, 4, 6]] }, out: 11, why: 'The painting needs 10, over 0, 1, 3, 5 or 0, 2, 3, 5. The van drives from 3 to 4 and then to 5: 2 + 4 + 2 + 3 = 11.' },
    { in: { n: 3, roads: [[0, 1, 5], [1, 2, 1]] }, out: 8, why: 'There is no other way, so the van goes back once: 0, 1, 2, 1, 2. That is 5 + 1 + 1 + 1.' },
    { in: { n: 4, roads: [[0, 1, 2], [2, 3, 2]] }, out: -1, why: 'Nobody gets from 0 to 3.' },
  ],
  cases: [
    { name: 'One road', in: { n: 2, roads: [[0, 1, 7]] } },
    { name: 'No roads', in: { n: 2, roads: [] } },
    { name: 'Four equal roads in a ring', in: { n: 4, roads: [[0, 1, 5], [1, 3, 5], [3, 2, 5], [2, 0, 5]] } },
    { name: 'Two roads between the same towns', in: { n: 2, roads: [[0, 1, 9], [1, 0, 4]] } },
    { name: 'Turning round beside the way', in: { n: 5, roads: [[0, 1, 10], [1, 4, 10], [1, 2, 1], [4, 3, 6], [0, 3, 40]] } },
    { name: 'Longest roads', in: { n: 3, roads: [[0, 1, 100000], [1, 2, 100000]] } },
    { name: 'The better way is found late', in: { n: 5, roads: [[0, 4, 20], [0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 4, 4], [0, 2, 9]] } },
    { name: 'The second number goes on', in: { n: 5, roads: [[0, 1, 3], [1, 2, 3], [0, 2, 7], [2, 3, 4], [3, 4, 5]] } },
    { name: 'Two ways of 6 and one of 8', in: { n: 5, roads: [[0, 1, 3], [1, 4, 3], [0, 2, 2], [2, 4, 4], [0, 3, 5], [3, 4, 3]] } },
  ],
  large: [500, 10000],
  random(r, n = r.int(2, 7)) {
    const big = n > 8, roads = []
    if (big) { for (let i = 1; i < n; i++) roads.push([i, r.int(Math.max(0, i - 30), i - 1), r.int(1, 1000)]); while (roads.length < 2 * n) { const a = r.int(0, n - 1), b = r.int(0, n - 1); if (a !== b) roads.push([a, b, r.int(1, 100000)]) } } else for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (roads.length < 9 && r.chance(0.6)) roads.push([a, b, r.int(1, 9)])
    return { n, roads: r.shuffle(roads) }
  },
  worst: (n) => ({ n, roads: Array.from({ length: 2 * n }, (_, i) => (i < n - 1 ? [n - 2 - i, n - 1 - i, 3] : [i % (n - 2), (i % (n - 2)) + 2, 50000 - i])) }),
  approaches: [{ code: { js: `
function secondShortest(n, roads) {
  const near = Array.from({ length: n }, () => []);
  for (const [a, b, length] of roads) {
    near[a].push([b, length]);
    near[b].push([a, length]);
  }

  const start = search(near, 0), goal = search(near, n - 1);   //@ search
  const best = start[n - 1];                      //@ search
  let second = Infinity;
  for (const [a, b, length] of roads) {
    for (const [x, y] of [[a, b], [b, a]]) {
      const d = start[x] + length + goal[y];      //@ force
      if (d > best && d < second) second = d;     //@ force better
    }
  }
  return second < Infinity ? second : -1;         //@ end
}

function search(near, from) {
  const distance = Array(near.length).fill(Infinity), waiting = [[0, from]];
  distance[from] = 0;
  while (waiting.length > 0) {
    const [d, town] = takeSmallest(waiting);
    if (d > distance[town]) continue;
    for (const [other, length] of near[town]) {
      if (d + length >= distance[other]) continue;
      distance[other] = d + length;
      add(waiting, [d + length, other]);
    }
  }
  return distance;
}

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
