// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const MOST = 1000000
const allOf = (n) => Math.min(50000, (n * (n + 1)) / 2)
function push(heap, x) { let i = heap.push(x) - 1; for (; i > 0 && heap[(i - 1) >> 1].worth < x.worth; i = (i - 1) >> 1) heap[i] = heap[(i - 1) >> 1]; heap[i] = x }
function pop(heap) {
  const top = heap[0], x = heap.pop()
  if (!heap.length) return top
  let i = 0
  for (let c = 1; c < heap.length; c = 2 * i + 1) { if (c + 1 < heap.length && heap[c + 1].worth > heap[c].worth) c++; if (heap[c].worth <= x.worth) break; heap[i] = heap[c]; i = c }
  heap[i] = x
  return top
}
function listed(kids, value) {
  const cells = [], line = [0]
  for (const v of line) { if (v < 0) { cells.push(null); continue } cells.push(value(v)); line.push(kids[v][0], kids[v][1]) }
  while (cells.at(-1) === null) cells.pop()
  return cells
}
const grow = (n) => Array.from({ length: n }, () => [-1, -1])
function shape(r, n, late) {
  const kids = grow(n), open = [[0, 0], [0, 1]]
  for (let v = 1; v < n; v++) {
    const at = r.chance(late) ? open.length - 1 - r.int(0, Math.min(3, open.length - 1)) : r.int(0, open.length - 1), [to, side] = open[at]
    open[at] = open.at(-1); open.pop()
    kids[to][side] = v
    open.push([v, 0], [v, 1])
  }
  return kids
}
function road(r, n) { const kids = grow(n); for (let v = 0; v < n - 1; v++) kids[v][r.int(0, 1)] = v + 1; return kids }
function roadAndTown(r, n) {
  const half = n >> 1, kids = road(r, half)
  for (const two of shape(r, n - half, 0)) kids.push(two.map((k) => (k < 0 ? k : k + half)))
  kids[half - 1][r.int(0, 1)] = half
  return kids
}
function farVillage(r, n) {
  const kids = road(r, n), sum = range(0, n).map((v) => r.int(-500, 500) + (v < n >> 2 ? 0 : 2000))
  return listed(kids, (v) => (v === n - 1 ? MOST : sum[v] - (sum[v - 1] ?? 0)))
}
export default {
  level: 'very hard',
  sections: ['heaps', 'tree-techniques'],
  call: {
    name: 'bestWays',
    takes: {
      root: { type: 'tree', label: 'Values of the villages', min: -MOST, max: MOST, least: 1, upTo: 200000, most: 9 },
      k: { type: 'int', label: 'Tours to find', min: 1, max: 50000, most: 15 },
    },
    gives: 'long[]',
    valid({ root, k }) {
      const n = root.filter((v) => v !== null).length, all = (n * (n + 1)) / 2
      if (k > all) return `There ${all === 1 ? 'is only one tour' : `are only ${all} tours`}, so k can be at most ${all}.`
    },
  },
  examples: [
    { in: { root: [2, -3, 4, -4, 8, -2, -6], k: 5 }, out: [11, 9, 8, 7, 6], why: 'The best tour is 8, -3, 2, 4. It loses 3 in between, but gains 6 after that. Going on from 4 to -2 makes 9. Then comes a visit to 8 alone, then 8, -3, 2 with 7, and then 2, 4 with 6.' },
    { in: { root: [-1, 3, 3], k: 6 }, out: [5, 3, 3, 2, 2, -1], why: 'Three villages make six tours. The one through all three is worth 5. Each 3 alone is a tour, and so is each 3 together with the -1. The last one is a visit to -1, and it counts although it is a loss.' },
  ],
  hidden: [
    { name: 'A single village', in: { root: [-4], k: 1 }, breaks: 'Starting with a best value of 0. The only tour is a visit to -4, and there has to be one.' },
    { name: 'Nothing but losses', in: { root: [-5, -2, -7, null, -3, -1], k: 8 }, breaks: 'Leaving out villages or whole branches that are negative. Here every tour is a loss, and short ones are the best.', catches: ['Leaves out tours of one village', 'Counts every tour from both ends'] },
    { name: 'All the tours there are', in: { root: [3, -1, 4, 2, null, null, -5], k: 15 }, breaks: 'Forgetting a tour or counting one twice. With 5 villages there are exactly 15.', catches: ['Counts every tour from both ends', 'Throws a taken end away', 'Takes only the best tour of each top', 'Counts the top twice'] },
    { name: 'Two good ones in the same branch', in: { root: [1, -9, 2, 7, 6], k: 4 }, breaks: 'Going down to both ends in the same branch. From 7 to 6 the tour turns at -9 and never comes to 1.', catches: ['Lets both ends lie in one branch'] },
    { name: 'Only left children', in: { root: [-2, 5, null, -3, null, 4], k: 10 }, breaks: 'Mistakes at the edges of the stretches. Over the top village the left stretch is the whole row, and the right one is a single place.', catches: ['Counts the top twice', 'Counts every tour from both ends'] },
    { name: 'All worth the same', in: { root: [0, 0, 0, 0, null, 0], k: 12 }, breaks: 'Comparing tours by what they are worth. All twelve are worth 0, and each of them counts.', catches: ['Lists each worth only once', 'Takes only the best tour of each top'] },
    { name: 'One end, many tours', in: { root: [1, 9, null, 1, 1, 1, null, null, 1], k: 10 }, breaks: 'Dropping a village after its first tour. Here 9 belongs to nearly all of the best ones.', catches: ['Throws a taken end away', 'Lists each worth only once'] },
    { name: 'A road and a town, 1,500 villages', size: 1500, make: (r, n) => ({ root: listed(roadAndTown(r, n), () => r.int(-MOST, MOST)), k: allOf(n) }), breaks: 'Mistakes that a small tree does not show, such as a wrong row in the table. There are 1.1 million tours, and the 50,000 best are asked for.', catches: ['Counts the top twice', 'Throws a taken end away', 'Lets both ends lie in one branch'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Small mistakes with the blocks. The best tours have different tops, and losses of a million stand beside gains of a million.', catches: ['every-way', 'Counts every tour from both ends', 'Lets both ends lie in one branch', 'Throws a taken end away'] },
    { name: 'Largest size, one road', size: 200000, make: (r, n) => ({ root: listed(road(r, n), () => r.int(900000, MOST)), k: allOf(n) }), breaks: 'Recursion that goes 200,000 calls deep, and sums in 32 bits. The best tours are worth about 190 billion.', catches: ['every-way', 'Adds in 32 bits'] },
    { name: 'Largest size, everybody wants to the end', size: 200000, make: (r, n) => ({ root: farVillage(r, n), k: allOf(n) }), breaks: 'Searching a branch again for each tour. The 50,000 best ones all have another top, and their other end is about 150,000 villages further down, or more.', catches: ['every-way'] },
    { name: 'Largest size, better with every step up', size: 200000, make: (r, n) => { const kids = roadAndTown(r, n); return { root: listed(kids, (v) => (v < n >> 1 ? r.int(100000, 200000) : r.int(-3, 3))), k: allOf(n) } }, breaks: 'Collecting the tours of one top after the other from below. Each village of the road has 100,000 tours that are better than all before.', catches: ['every-way'] },
    { name: 'Largest size, only losses', size: 200000, make: (r, n) => ({ root: listed(shape(r, n, 0), (v) => (v % 1000 ? r.int(-MOST, -1) : -MOST)), k: allOf(n) }), breaks: 'Taking long tours for good ones. Each village is a loss, so the best tours are visits to one of them or a few.', catches: ['every-way', 'Leaves out tours of one village'] },
  ],
  random(r, n) {
    if (n !== undefined) return { root: listed(shape(r, n, 0.5), () => r.int(-MOST, MOST)), k: allOf(n) }
    const size = r.int(1, 9), most = r.pick([1, 3, 9])
    return { root: listed(shape(r, size, r.pick([0, 0.4, 0.8])), () => r.int(-most, most)), k: r.int(1, Math.min(15, allOf(size))) }
  },
  worst: (n) => ({ root: listed(grow(n).map((two, v) => [-1, v + 1 < n ? v + 1 : -1]), (v) => (v % 2 ? 1 : -1)), k: allOf(n) }),
  approaches: [{ code: { js: `
function bestWays(root, k) {
  const nodes = [root], left = [], right = [], total = [root.value];
  const number = (child, v) => {
    if (!child) return -1;
    total.push(total[v] + child.value);
    return nodes.push(child) - 1;
  };
  for (let v = 0; v < nodes.length; v++) {
    left.push(number(nodes[v].left, v));
    right.push(number(nodes[v].right, v));
  }
  const n = nodes.length, size = Array(n).fill(1);
  for (let v = n - 1; v >= 0; v--) {
    for (const child of [left[v], right[v]]) if (child >= 0) size[v] += size[child];
  }
  // first: where the branch of v begins in the row, place: where v itself stands.
  const first = Array(n).fill(0), place = Array(n).fill(0), sums = Array(n).fill(0);
  for (let v = 0; v < n; v++) {
    place[v] = first[v] + (left[v] < 0 ? 0 : size[left[v]]);
    sums[place[v]] = total[v];                                   //@ line
    if (left[v] >= 0) first[left[v]] = first[v];
    if (right[v] >= 0) first[right[v]] = place[v] + 1;
  }
  const largest = prepare(sums), heap = [];
  // The best pair with one end in a..b and the other in c..d.
  const offer = (a, b, c, d, less) => {
    const x = largest(a, b), y = largest(c, d);                  //@ ends
    push(heap, { worth: sums[x] + sums[y] - less, a, b, c, d, x, y, less });   //@ ends
  };
  for (let v = 0; v < n; v++) {
    const last = first[v] + size[v] - 1, less = 2 * total[v] - nodes[v].value;
    offer(first[v], place[v], place[v], last, less);             //@ tops
  }
  const ways = [];
  while (ways.length < k) {
    const { worth, a, b, c, d, x, y, less } = pop(heap);         //@ take
    ways.push(worth);                                            //@ take
    if (a < x) offer(a, x - 1, c, d, less);                      //@ before-x
    if (x < b) offer(x + 1, b, c, d, less);                      //@ after-x
    if (c < y) offer(x, x, c, y - 1, less);                      //@ before-y
    if (y < d) offer(x, x, y + 1, d, less);                      //@ after-y
  }
  return ways;
}

// Returns a function that tells where the largest sum between two places is.
function prepare(sums) {
  const larger = (i, j) => (sums[i] < sums[j] ? j : i);
  const table = [Int32Array.from(sums, (_, i) => i)];
  for (let half = 1; 2 * half <= sums.length; half *= 2) {
    const row = table[table.length - 1];
    table.push(row.subarray(half).map((_, i) => larger(row[i], row[i + half])));
  }
  return (a, b) => {
    const row = table[31 - Math.clz32(b - a + 1)];
    return larger(row[a], row[b + 1 - 2 ** (31 - Math.clz32(b - a + 1))]);
  };
}

function push(heap, entry) {
  let i = heap.push(entry) - 1;
  for (; i > 0 && heap[(i - 1) >> 1].worth < entry.worth; i = (i - 1) >> 1) {
    heap[i] = heap[(i - 1) >> 1];
  }
  heap[i] = entry;
}

function pop(heap) {
  const top = heap[0], entry = heap.pop();
  let i = 0;
  for (let child = 1; child < heap.length; child = 2 * i + 1) {
    if (child + 1 < heap.length && heap[child + 1].worth > heap[child].worth) child++;
    if (heap[child].worth <= entry.worth) break;
    heap[i] = heap[child];
    i = child;
  }
  if (heap.length > 0) heap[i] = entry;
  return top;
}
` } }],
}
