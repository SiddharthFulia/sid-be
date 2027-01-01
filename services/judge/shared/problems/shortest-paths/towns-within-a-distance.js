// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const ends = ([a, b]) => [a, b]
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
export default {
  level: 'easy',
  call: {
    name: 'townsInReach',
    takes: {
      n: { type: 'int', label: 'Towns', min: 1, max: 5000, most: 8 },
      roads: { type: 'int[][]', label: 'Roads (town, town, km)', min: 0, max: 4999, least: 0, upTo: 10000, most: 11 },
      start: { type: 'int', label: 'Start', min: 0, max: 4999 },
      reach: { type: 'int', label: 'Kilometres in the battery', min: 0, max: 100000 },
    },
    gives: 'int[]',
    valid({ n, roads, start }) {
      if (roads.some((r) => r.length !== 3)) return 'Each road needs two towns and its kilometres, such as [0, 3, 5].'
      const far = [start, ...roads.flatMap(ends)].find((x) => x >= n)
      if (far !== undefined) return `There is no town ${far}. With ${n} towns the last one is ${n - 1}.`
      if (roads.some(([a, b]) => a === b)) return 'A road joins two different towns.'
      if (roads.some((r) => r[2] < 1 || r[2] > 1000)) return 'Each road has 1 to 1,000 kilometres.'
    },
  },
  examples: [
    { in: { n: 7, roads: [[4, 2, 1], [1, 4, 3], [3, 1, 8], [0, 1, 3], [5, 6, 5], [3, 0, 4], [3, 5, 6], [5, 4, 7]], start: 3, reach: 10 }, out: [0, 1, 3, 4, 5], why: 'Town 4 is exactly 10 km away, over 0 and 1: 4 + 3 + 3. Towns 2 and 6 are 11 km away, so the battery is empty just before you arrive.' },
    { in: { n: 5, roads: [[0, 1, 2], [1, 2, 2], [4, 3, 1]], start: 1, reach: 50 }, out: [0, 1, 2], why: 'The battery would last much longer, but no road leads to 3 and 4.' },
    { in: { n: 3, roads: [[0, 1, 1], [1, 2, 1]], start: 2, reach: 0 }, out: [2], why: 'With an empty battery you stay where you are.' },
  ],
  cases: [
    { name: 'One town', in: { n: 1, roads: [], start: 0, reach: 7 } },
    { name: 'All towns lie on the limit', in: { n: 4, roads: [[0, 1, 5], [0, 2, 5], [3, 0, 5]], start: 0, reach: 5 } },
    { name: 'One kilometre too few', in: { n: 4, roads: [[0, 1, 5], [0, 2, 5], [3, 0, 5]], start: 0, reach: 4 } },
    { name: 'Short roads that add up', in: { n: 6, roads: [[0, 1, 3], [1, 2, 3], [2, 3, 3], [3, 4, 3], [4, 5, 3]], start: 0, reach: 9 } },
    { name: 'The long way round is shorter', in: { n: 6, roads: [[5, 0, 20], [5, 4, 2], [4, 3, 2], [3, 2, 2], [2, 1, 2], [1, 0, 2]], start: 5, reach: 10 } },
    { name: 'Two roads between the same towns', in: { n: 3, roads: [[0, 1, 9], [1, 0, 2], [1, 2, 3]], start: 0, reach: 5 } },
    { name: 'Two ways to the same town', in: { n: 5, roads: [[2, 4, 8], [2, 0, 1], [0, 4, 1], [4, 1, 6], [1, 3, 1]], start: 2, reach: 8 } },
    { name: 'A very long tour', in: { n: 3, roads: [[0, 1, 1000], [1, 2, 1000]], start: 0, reach: 100000 } },
  ],
  large: [500, 5000],
  random(r, n = r.int(1, 7)) {
    if (n > 7) return { n, roads: r.list(2 * n, () => { const a = r.int(0, n - 1); return [a, (a + r.int(1, n - 1)) % n, r.int(1, 1000)] }), start: r.int(0, n - 1), reach: 1600 }
    const roads = []
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (roads.length < 10 && r.chance(0.45)) roads.push(r.chance(0.5) ? [a, b, r.int(1, 9)] : [b, a, r.int(1, 9)])
    return { n, roads: r.shuffle(roads), start: r.int(0, n - 1), reach: r.int(0, 12) }
  },
  worst: (n) => ({ n, roads: Array.from({ length: 2 * n }, (_, i) => (i < n - 1 ? [n - 2 - i, n - 1 - i, 1] : [(i * 17) % n, ((i * 17) % n + 1 + (i % (n - 1))) % n, 1000])), start: 0, reach: 100000 }),
  approaches: [{ code: { js: `
function townsInReach(n, roads, start, reach) {
  const near = Array.from({ length: n }, () => []);
  for (const [a, b, km] of roads) {
    near[a].push([b, km]);
    near[b].push([a, km]);
  }

  const far = Array(n).fill(Infinity), done = Array(n).fill(false);
  far[start] = 0;                                //@ begin
  const waiting = [[0, start]];                  //@ begin
  while (waiting.length > 0) {
    const [d, town] = takeSmallest(waiting);     //@ take
    if (d > reach) break;                        //@ stop
    if (done[town]) continue;                    //@ old
    done[town] = true;                           //@ take
    for (const [other, km] of near[town]) {      //@ take
      if (d + km < far[other]) {                 //@ take
        far[other] = d + km;                     //@ nearer
        add(waiting, [d + km, other]);           //@ nearer
      }
    }
  }

  const towns = [];
  for (let town = 0; town < n; town++) if (done[town]) towns.push(town);   //@ end
  return towns;                                  //@ end
}

// A small heap: the entry with the smallest first number is at place 0.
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
