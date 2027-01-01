// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
export default {
  level: 'medium',
  call: {
    name: 'meetingTown',
    takes: {
      n: { type: 'int', label: 'Towns', min: 1, max: 200, most: 6 },
      roads: { type: 'int[][]', label: 'Roads (a, b, minutes)', min: 0, max: 1000, least: 0, upTo: 1000, most: 8 },
      homes: { type: 'int[]', label: 'Towns of the friends', min: 0, max: 199, least: 1, upTo: 1000, most: 5 },
    },
    gives: 'int',
    valid({ n, roads, homes }) {
      for (const road of roads) {
        if (road.length !== 3) return 'Each road needs two towns and its minutes, such as [0, 1, 15].'
        if (road[0] >= n || road[1] >= n) return `There is no town ${Math.max(road[0], road[1])}. With ${n} towns the last one is ${n - 1}.`
        if (road[0] === road[1]) return `A road leads from town ${road[0]} to itself.`
        if (road[2] < 1) return 'A drive takes at least 1 minute.'
      }
      const no = homes.find((x) => x >= n)
      if (no !== undefined) return `A friend lives in town ${no}, but the last town is ${n - 1}.`
    },
  },
  examples: [
    { in: { n: 6, roads: [[0, 1, 3], [1, 2, 1], [0, 3, 2], [1, 4, 2], [3, 4, 2], [4, 5, 3], [2, 5, 7]], homes: [2, 0, 4, 5, 2] }, out: 1, why: 'To town 1 they drive 1 + 3 + 2 + 5 + 1 = 12 minutes. Nobody lives there, but every other town needs at least 13.' },
    { in: { n: 4, roads: [[0, 1, 4], [2, 3, 6]], homes: [0, 3] }, out: -1, why: 'No road joins the two halves. There is no town that both can reach.' },
    { in: { n: 3, roads: [[0, 1, 4], [1, 2, 4]], homes: [0, 2] }, out: 0, why: 'Any of the three towns costs 8 minutes in all. Take the one with the smallest number.' },
  ],
  cases: [
    { name: 'A friend alone stays at home', in: { n: 3, roads: [[0, 1, 2], [1, 2, 2]], homes: [2] } },
    { name: 'Two roads between the same towns', in: { n: 3, roads: [[0, 1, 2], [0, 1, 20], [1, 2, 5], [0, 2, 6]], homes: [0, 1, 2] } },
    { name: 'One friend is cut off', in: { n: 5, roads: [[0, 1, 1], [1, 2, 1], [0, 2, 1]], homes: [0, 1, 4] } },
    { name: 'Two groups with roads of their own', in: { n: 6, roads: [[0, 1, 9], [2, 3, 1], [3, 4, 1], [4, 5, 1]], homes: [0, 2, 5, 5] } },
    { name: 'Towns that nobody reaches', in: { n: 5, roads: [[1, 3, 4], [3, 4, 4]], homes: [1, 4, 4] } },
    { name: 'A star', in: { n: 5, roads: [[0, 4, 3], [1, 4, 3], [2, 4, 3], [3, 4, 3]], homes: [0, 1, 2, 3] } },
    { name: 'Two crossings', in: { n: 6, roads: [[0, 1, 2], [1, 2, 2], [1, 3, 1], [3, 4, 2], [3, 5, 2]], homes: [0, 2, 4, 5] } },
    { name: 'The direct road is not the quickest', in: { n: 4, roads: [[0, 1, 1000], [0, 2, 2], [2, 3, 2], [3, 1, 2]], homes: [0, 1, 1] } },
    { name: 'Many friends at one end', in: { n: 5, roads: [[0, 1, 1], [1, 2, 1], [2, 3, 1], [3, 4, 1]], homes: [0, 2, 3, 4, 4] } },
    { name: 'Several good towns, but not the first', in: { n: 5, roads: [[0, 1, 5], [1, 2, 1], [2, 3, 1], [3, 4, 1]], homes: [1, 4] } },
    { name: 'One town and no road', in: { n: 1, roads: [], homes: [0] } },
  ],
  large: [20, 200],
  random(r, n = r.int(2, 6)) {
    const big = n > 8, roads = []
    if (big) { for (let i = 1; i < n; i++) roads.push([i, r.int(Math.max(0, i - 9), i - 1), r.int(1, 200)]); while (roads.length < 5 * n) { const a = r.int(0, n - 1), b = r.int(0, n - 1); if (a !== b) roads.push([a, b, r.int(20, 1000)]) } } else for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (roads.length < 8 && r.chance(0.6)) roads.push([a, b, r.int(1, 9)])
    return { n, roads: r.shuffle(roads), homes: r.list(big ? 5 * n : r.int(1, 5), () => r.int(0, n - 1)) }
  },
  worst: (n) => ({ n, roads: Array.from({ length: 5 * n }, (_, i) => [i % n, (i + 1 + Math.floor(i / n)) % n, 1 + Math.floor(i / n) * 9]).filter((r) => r[0] !== r[1]), homes: Array.from({ length: 5 * n }, (_, i) => (i * i + (i >> 1)) % n) }),
  approaches: [{ code: { js: `
function meetingTown(n, roads, homes) {
  const near = Array.from({ length: n }, () => []);
  for (const [a, b, minutes] of roads) {
    near[a].push([b, minutes]);
    near[b].push([a, minutes]);
  }
  const friends = Array(n).fill(0);
  for (const home of homes) friends[home]++;

  const sums = Array(n).fill(0);                  //@ begin
  for (let home = 0; home < n; home++) {
    if (friends[home] === 0) continue;
    const found = search(near, home);             //@ search
    for (let town = 0; town < n; town++) sums[town] += found[town] * friends[home];   //@ add
  }

  const least = Math.min(...sums);                //@ end
  return least < Infinity ? sums.indexOf(least) : -1;   //@ end
}

function search(near, start) {
  const found = Array(near.length).fill(Infinity);
  found[start] = 0;
  const waiting = [[0, start]];
  while (waiting.length > 0) {
    const [d, town] = takeSmallest(waiting);
    if (d > found[town]) continue;
    for (const [other, minutes] of near[town]) {
      if (d + minutes >= found[other]) continue;
      found[other] = d + minutes;                 //@ search
      add(waiting, [d + minutes, other]);
    }
  }
  return found;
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
