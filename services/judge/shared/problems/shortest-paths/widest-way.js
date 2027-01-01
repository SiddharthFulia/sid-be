// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'widestBoat',
    takes: {
      n: { type: 'int', label: 'Harbours', min: 2, max: 20000, most: 8 },
      canals: { type: 'int[][]', label: 'Canals (from, to, width)', min: 0, max: 100000, least: 0, upTo: 40000, most: 11 },
      start: { type: 'int', label: 'Start', min: 0, max: 19999 },
      goal: { type: 'int', label: 'Goal', min: 0, max: 19999 },
    },
    gives: 'int',
    valid({ n, canals, start, goal }) {
      for (const canal of canals) {
        if (canal.length !== 3) return 'Each canal needs two harbours and a width, such as [0, 3, 7].'
        if (canal[0] >= n || canal[1] >= n) return `There is no harbour ${Math.max(canal[0], canal[1])}. With ${n} harbours the last one is ${n - 1}.`
        if (canal[0] === canal[1]) return `A canal leads from harbour ${canal[0]} to itself.`
        if (canal[2] < 1) return 'The width of a canal is at least 1.'
      }
      if (start >= n || goal >= n) return `Start and goal have to be harbours from 0 to ${n - 1}.`
      if (start === goal) return 'Start and goal have to be different harbours.'
    },
  },
  examples: [
    { in: { n: 6, canals: [[0, 1, 9], [0, 2, 4], [1, 2, 7], [1, 3, 8], [2, 4, 6], [3, 4, 5], [3, 5, 3], [4, 5, 6]], start: 0, goal: 5 }, out: 6, why: 'Over 0, 1, 2, 4, 5 the narrowest canal is 6 wide. Every other way has a narrower one in it.' },
    { in: { n: 4, canals: [[0, 1, 5], [0, 1, 8], [1, 3, 7], [2, 0, 9]], start: 3, goal: 0 }, out: 7, why: 'Between 0 and 1 there are two canals, and the boat takes the one with 8. So the 7 between 3 and 1 decides.' },
    { in: { n: 4, canals: [[0, 1, 6], [2, 3, 6]], start: 0, goal: 3 }, out: 0, why: 'From 0 only 1 can be reached, however narrow the boat is.' },
  ],
  cases: [
    { name: 'One canal', in: { n: 2, canals: [[1, 0, 100000]], start: 0, goal: 1 } },
    { name: 'No canals', in: { n: 3, canals: [], start: 2, goal: 0 } },
    { name: 'The widest canal leads into a dead end', in: { n: 6, canals: [[0, 1, 5], [0, 2, 9], [2, 3, 9], [1, 4, 5], [4, 5, 6], [3, 2, 2], [2, 5, 1]], start: 0, goal: 5 } },
    { name: 'The direct canal is narrow', in: { n: 5, canals: [[0, 4, 2], [0, 1, 5], [1, 2, 4], [2, 3, 6], [3, 4, 5]], start: 0, goal: 4 } },
    { name: 'One narrow canal on every way', in: { n: 6, canals: [[0, 1, 90], [1, 2, 80], [0, 2, 70], [2, 3, 1], [3, 4, 90], [4, 5, 90], [3, 5, 60]], start: 5, goal: 0 } },
    { name: 'All canals equally wide', in: { n: 5, canals: [[0, 1, 7], [1, 2, 7], [2, 3, 7], [3, 4, 7], [4, 0, 7]], start: 1, goal: 4 } },
    { name: 'A harbour gets better twice', in: { n: 5, canals: [[0, 3, 2], [0, 1, 9], [1, 3, 5], [1, 2, 8], [2, 3, 7], [3, 4, 9]], start: 0, goal: 4 } },
    { name: 'Many harbours waiting', in: { n: 8, canals: [[2, 1, 5], [5, 7, 2], [2, 0, 10], [4, 7, 9], [3, 5, 5], [4, 2, 18], [6, 5, 16], [6, 1, 14], [3, 1, 3], [0, 3, 19], [0, 6, 16], [4, 1, 7], [6, 7, 1]], start: 0, goal: 7 } },
    { name: 'A narrow start, then wide canals', in: { n: 5, canals: [[0, 1, 3], [1, 2, 50], [2, 4, 40], [0, 3, 2], [3, 4, 60]], start: 0, goal: 4 } },
  ],
  large: [500, 20000],
  random(r, n = r.int(2, 8)) {
    const canals = [], m = n > 8 ? 2 * n : r.int(1, 11), top = n > 8 ? 100000 : 12
    if (n > 8) for (let i = 1; i < n; i++) canals.push([i, r.int(Math.max(0, i - 40), i - 1), r.int(1, top)])
    // On a small map at most two canals between the same harbours, more of them cannot be drawn
    for (let t = 0; canals.length < m && t < 4 * m; t++) { const a = r.int(0, n - 1), b = r.int(0, n - 1); if (a !== b && (n > 8 || canals.filter((x) => [x[0], x[1]].includes(a) && [x[0], x[1]].includes(b)).length < 2)) canals.push([a, b, r.int(1, top)]) }
    const start = r.int(0, n - 1)
    return { n, canals: r.shuffle(canals), start, goal: (start + r.int(1, n - 1)) % n }
  },
  worst(n) {
    const canals = []
    for (let i = 1; i < n; i++) canals.push([i - 1, i, 50000 + ((i * 7919) % 49999)])
    for (let i = 0; i < n; i++) canals.push([i, (i * 7 + 3) % n === i ? (i + 1) % n : (i * 7 + 3) % n, i + 1])
    return { n, canals, start: 0, goal: n - 1 }
  },
  approaches: [{ code: { js: `
function widestBoat(n, canals, start, goal) {
  const near = Array.from({ length: n }, () => []);
  for (const [a, b, width] of canals) {
    near[a].push([b, width]);
    near[b].push([a, width]);
  }

  const best = Array(n).fill(0);                     //@ begin
  best[start] = Infinity;                            //@ begin
  const waiting = [[Infinity, start]];               //@ begin
  while (waiting.length > 0) {
    const [boat, harbour] = takeLargest(waiting);    //@ take
    if (harbour === goal) return boat;               //@ found
    if (boat < best[harbour]) continue;              //@ old
    for (const [other, width] of near[harbour]) {    //@ take
      const fits = Math.min(boat, width);            //@ take
      if (fits > best[other]) {                      //@ take
        best[other] = fits;                          //@ better
        add(waiting, [fits, other]);                 //@ better
      }
    }
  }
  return 0;                                          //@ none
}

// JavaScript has no heap of its own, so here is a small one.
function add(heap, item) {
  let i = heap.push(item) - 1;
  while (i > 0) {
    const parent = (i - 1) >> 1;
    if (heap[parent][0] >= heap[i][0]) break;
    [heap[parent], heap[i]] = [heap[i], heap[parent]];
    i = parent;
  }
}

function takeLargest(heap) {
  const top = heap[0], last = heap.pop();
  if (heap.length === 0) return top;
  heap[0] = last;
  for (let i = 0; ;) {
    let child = 2 * i + 1;
    if (child + 1 < heap.length && heap[child + 1][0] > heap[child][0]) child++;
    if (child >= heap.length || heap[i][0] >= heap[child][0]) return top;
    [heap[i], heap[child]] = [heap[child], heap[i]];
    i = child;
  }
}
` } }],
}
