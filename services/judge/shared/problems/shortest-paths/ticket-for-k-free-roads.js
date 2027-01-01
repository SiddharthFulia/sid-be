// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
export default {
  level: 'hard',
  sections: ['heaps'],
  call: {
    name: 'quickestTrip',
    takes: {
      n: { type: 'int', label: 'Towns', min: 2, max: 5000, most: 6 },
      paths: { type: 'int[][]', label: 'Paths (a, b, minutes)', min: 0, max: 100000, least: 0, upTo: 10000, most: 8 },
      k: { type: 'int', label: 'Flights', min: 0, max: 5, most: 2 },
    },
    gives: 'int',
    valid({ n, paths }) {
      for (const p of paths) {
        if (p.length !== 3) return 'Each path needs two towns and its minutes, such as [0, 1, 5].'
        if (p[0] >= n || p[1] >= n) return `There is no town ${Math.max(p[0], p[1])}. With ${n} towns the last one is ${n - 1}.`
        if (p[0] === p[1]) return `A path leads from town ${p[0]} to itself.`
        if (p[2] < 1) return 'A path takes at least 1 minute.'
      }
    },
  },
  examples: [
    { in: { n: 5, paths: [[0, 1, 3], [1, 4, 4], [0, 2, 1], [2, 3, 9], [3, 4, 1], [1, 3, 5]], k: 1 }, out: 2, why: 'Walk from 0 to 2, fly to 3 and walk to 4: 1 + 0 + 1. On foot this way is the slowest of all, with 11 minutes.' },
    { in: { n: 3, paths: [[0, 1, 4], [1, 2, 6]], k: 2 }, out: 0, why: 'There are only two paths, and the carpet carries you along both.' },
    { in: { n: 4, paths: [[0, 1, 3], [1, 3, 8], [0, 2, 5], [2, 3, 5]], k: 0 }, out: 10, why: 'Without the carpet you walk over 2, which takes 5 + 5.' },
  ],
  cases: [
    { name: 'More flights than paths', in: { n: 2, paths: [[0, 1, 5]], k: 2 } },
    { name: 'No way to the palace', in: { n: 4, paths: [[0, 1, 2], [2, 3, 2]], k: 2 } },
    { name: 'No paths at all', in: { n: 3, paths: [], k: 5 } },
    { name: 'The palace is next door', in: { n: 3, paths: [[0, 2, 7], [1, 0, 9]], k: 2 } },
    { name: 'The longest path leads elsewhere', in: { n: 4, paths: [[0, 1, 6], [1, 3, 7], [1, 2, 50]], k: 1 } },
    { name: 'Save the flight for later', in: { n: 5, paths: [[0, 1, 4], [1, 2, 3], [2, 3, 20], [3, 4, 2]], k: 1 } },
    { name: 'Three flights and a long chain', in: { n: 6, paths: [[0, 1, 9], [1, 2, 2], [2, 3, 8], [3, 4, 7], [4, 5, 3]], k: 3 } },
    { name: 'A detour with one long path', in: { n: 6, paths: [[0, 1, 5], [1, 5, 5], [0, 2, 1], [2, 3, 100000], [3, 4, 1], [4, 5, 1]], k: 1 } },
    { name: 'Two long paths, two flights', in: { n: 6, paths: [[0, 1, 4], [1, 3, 4], [3, 5, 4], [0, 2, 40], [2, 4, 1], [4, 5, 40]], k: 2 } },
  ],
  large: [500, 5000],
  random(r, n = r.int(2, 6)) {
    const big = n > 8, paths = []
    if (big) { for (let i = 1; i < n; i++) paths.push([i, r.int(Math.max(0, i - 20), i - 1), r.int(1, 1000)]); while (paths.length < 2 * n) { const a = r.int(0, n - 1), b = Math.min(n - 1, r.int(Math.max(0, a - 100), a + 100)); if (a !== b) paths.push([a, b, r.int(1, 5000)]) } } else for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (paths.length < 8 && r.chance(0.55)) paths.push([a, b, r.int(1, 12)])
    return { n, paths: r.shuffle(paths), k: big ? 3 : r.int(0, 2) }
  },
  worst: (n) => ({ n, paths: Array.from({ length: 2 * n }, (_, i) => (i < n - 1 ? [i, i + 1, 1 + ((i * 7) % 50)] : [i % (n - 3), (i % (n - 3)) + 3, 150 - (i % 90)])), k: 5 }),
  approaches: [{ code: { js: `
function quickestTrip(n, paths, k) {
  const near = Array.from({ length: n }, () => []);
  for (const [a, b, minutes] of paths) {
    near[a].push([b, minutes]);
    near[b].push([a, minutes]);
  }

  function walkOn(row) {
    const waiting = [];
    for (let i = 0; i < n; i++) if (row[i] < Infinity) add(waiting, [row[i], i]);
    while (waiting.length > 0) {
      const [d, town] = takeSmallest(waiting);
      if (d > row[town]) continue;
      for (const [other, minutes] of near[town]) {
        if (d + minutes >= row[other]) continue;
        row[other] = d + minutes;                 //@ walk
        add(waiting, [row[other], other]);        //@ walk
      }
    }
  }

  let row = Array(n).fill(Infinity);
  row[0] = 0;                                     //@ begin
  walkOn(row);
  for (let flight = 1; flight <= k; flight++) {
    const after = [...row];
    for (const [a, b] of paths) {
      after[a] = Math.min(after[a], row[b]);      //@ fly
      after[b] = Math.min(after[b], row[a]);      //@ fly
    }
    if (after.every((d, i) => d === row[i])) break;   //@ same
    walkOn(after);
    row = after;
  }
  return row[n - 1] < Infinity ? row[n - 1] : -1; //@ end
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
