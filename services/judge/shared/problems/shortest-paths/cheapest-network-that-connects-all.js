// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const nodesOf = (n) => Array.from({ length: n }, (_, i) => i)
const ends = ([a, b]) => [a, b]
function groupsOf(n, links) {
  const top = nodesOf(n), find = (x) => { while (top[x] !== x) { top[x] = top[top[x]]; x = top[x] } return x }
  for (const [a, b] of links) top[find(a)] = find(b)
  return top.map((_, x) => find(x))
}
export default {
  level: 'medium',
  call: {
    name: 'fewestMinutes',
    takes: {
      n: { type: 'int', label: 'Houses', min: 1, max: 10000, most: 7 },
      paths: { type: 'int[][]', label: 'Paths (house, house, minutes)', min: 0, max: 10000, least: 0, upTo: 25000, most: 10 },
    },
    gives: 'int',
    valid({ n, paths }) {
      if (paths.some((p) => p.length !== 3)) return 'Each path needs two houses and the minutes, such as [0, 3, 5].'
      const far = paths.flatMap(ends).find((x) => x >= n)
      if (far !== undefined) return `There is no house ${far}. With ${n} houses the last one is ${n - 1}.`
      if (paths.some(([a, b]) => a === b)) return 'A path joins two different houses.'
      if (paths.some(([, , m]) => m < 1 || m > 10000)) return 'Each path takes 1 to 10,000 minutes.'
      const cut = groupsOf(n, paths).findIndex((g, i, all) => g !== all[0])
      if (cut > 0) return `House ${cut} cannot be reached from house 0, even with all paths cleared.`
    },
  },
  examples: [
    { in: { n: 6, paths: [[0, 1, 3], [0, 3, 4], [1, 3, 2], [1, 2, 7], [1, 4, 8], [3, 4, 9], [2, 4, 6], [2, 5, 5], [4, 5, 1]] }, out: 18, why: 'Clear 4-5, 1-3, 0-1, 2-5 and 1-2: 1 + 2 + 3 + 5 + 7 = 18. The five cheapest paths take only 15 minutes, but they leave the houses in two groups.' },
    { in: { n: 4, paths: [[0, 1, 5], [1, 2, 5], [2, 3, 5], [3, 0, 5]] }, out: 15, why: 'Any three of the four paths will do. The fourth would only close a ring.' },
    { in: { n: 2, paths: [[0, 1, 9], [1, 0, 4]] }, out: 4, why: 'Two paths join the same two houses. The one with less snow is enough.' },
  ],
  cases: [
    { name: 'One house', in: { n: 1, paths: [] } },
    { name: 'A chain, all are needed', in: { n: 5, paths: [[3, 4, 2], [0, 1, 9], [2, 1, 1], [2, 3, 6]] } },
    { name: 'The dearest path is needed', in: { n: 6, paths: [[0, 1, 1], [1, 2, 1], [2, 0, 1], [3, 4, 1], [4, 5, 1], [5, 3, 1], [2, 3, 10000]] } },
    { name: 'Everything takes the same time', in: { n: 4, paths: [[0, 1, 3], [0, 2, 3], [0, 3, 3], [1, 2, 3], [1, 3, 3], [2, 3, 3]] } },
    { name: 'Straight to all, or from one to the next', in: { n: 5, paths: [[0, 1, 5], [0, 2, 6], [0, 3, 7], [0, 4, 8], [1, 2, 2], [2, 3, 2], [3, 4, 2]] } },
    { name: 'Pairs that meet late', in: { n: 6, paths: [[0, 1, 1], [2, 3, 2], [4, 5, 3], [1, 2, 8], [3, 4, 9], [5, 0, 7]] } },
    { name: 'Two paths side by side, twice', in: { n: 3, paths: [[0, 1, 6], [0, 1, 2], [2, 1, 3], [1, 2, 1]] } },
  ],
  large: [500, 10000],
  random(r, n = r.int(2, 6)) {
    const paths = Array.from({ length: n - 1 }, (_, i) => [i + 1, r.int(Math.max(0, i - 40), i), r.int(1, n > 7 ? 10000 : 9)])
    if (n > 7) while (paths.length < 2.5 * n) { const a = r.int(0, n - 1); paths.push([a, (a + r.int(1, n - 1)) % n, r.int(1, 10000)]) }
    else for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (paths.length < 9 && r.chance(0.45) && !paths.some(([x, y]) => x === b && y === a)) paths.push([a, b, r.int(1, 9)])
    return { n, paths: r.shuffle(paths) }
  },
  worst: (n) => ({ n, paths: Array.from({ length: Math.floor(2.5 * n) }, (_, i) => (i < n - 1 ? [i, i + 1, 10000 - (i % 5000)] : [(i * 17) % n, ((i * 17) % n + 1 + (i % (n - 1))) % n, 1 + ((i * 7919) % 5000)])) }),
  approaches: [{ code: { js: `
function fewestMinutes(n, paths) {
  const near = Array.from({ length: n }, () => []);
  for (const [a, b, minutes] of paths) {
    near[a].push([minutes, b]);
    near[b].push([minutes, a]);
  }

  const connected = Array(n).fill(false);
  let left = n, total = 0;
  const waiting = [[0, 0]];                           //@ begin
  while (left > 0) {
    const [minutes, house] = takeSmallest(waiting);   //@ take
    if (connected[house]) continue;                   //@ skip
    connected[house] = true;                          //@ take
    left--;                                           //@ take
    total += minutes;                                 //@ take
    for (const path of near[house]) {                 //@ out
      if (!connected[path[1]]) add(waiting, path);    //@ out
    }
  }
  return total;                                       //@ end
}

// A small heap, because JavaScript brings none along.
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
