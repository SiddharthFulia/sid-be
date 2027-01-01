// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const places = (n) => Array.from({ length: n }, (_, i) => i)
const blocks = (k, wide) => ({ n: k * (wide + 1) + 1, streets: places(k).flatMap((i) => places(wide).flatMap((j) => [[i * (wide + 1), i * (wide + 1) + 1 + j, 1], [i * (wide + 1) + 1 + j, (i + 1) * (wide + 1), 1]])) })
const chessboard = (n, len) => {
  const side = Math.max(2, Math.floor(Math.sqrt(n))), streets = []
  for (let i = 0; i < n; i++) { if ((i + 1) % side && i + 1 < n) streets.push([i, i + 1, len(i)]); if (i + side < n) streets.push([i, i + side, len(i)]) }
  for (let i = 0; streets.length < 2 * n; i++) if ((i + 1) % side) streets.push([i, i + side + 1, 1000])
  return { n, streets }
}
export default {
  level: 'medium',
  call: {
    name: 'shortestWays',
    takes: {
      n: { type: 'int', label: 'Crossings', min: 2, max: 2000, most: 8 },
      streets: { type: 'int[][]', label: 'Streets (from, to, minutes)', min: 0, max: 1999, least: 0, upTo: 4000, most: 11 },
    },
    gives: 'int',
    valid({ n, streets }) {
      const known = new Set()
      for (const street of streets) {
        if (street.length !== 3) return 'Each street needs two crossings and the minutes, such as [0, 3, 7].'
        const [a, b, minutes] = street, key = a < b ? `${a} ${b}` : `${b} ${a}`
        if (a >= n || b >= n) return `There is no crossing ${Math.max(a, b)}. With ${n} crossings the last one is ${n - 1}.`
        if (a === b) return `A street leads from crossing ${a} to itself.`
        if (minutes < 1 || minutes > 1000) return 'Each street takes 1 to 1,000 minutes.'
        if (known.has(key)) return `There are two streets between ${a} and ${b}. One is allowed.`
        known.add(key)
      }
    },
  },
  examples: [
    { in: { n: 6, streets: [[0, 1, 2], [0, 2, 3], [1, 2, 1], [1, 3, 5], [2, 3, 3], [2, 4, 4], [3, 4, 1], [3, 5, 2], [4, 5, 1]] }, out: 6, why: 'The least time is 8 minutes. There are 2 ways of 3 minutes to crossing 2, and 3 ways of 5 minutes from there to work.' },
    { in: { n: 4, streets: [[0, 3, 10], [0, 1, 3], [1, 3, 7], [0, 2, 5], [2, 3, 4]] }, out: 1, why: 'Only the way over 2 takes 9 minutes. The other two take 10.' },
    { in: { n: 4, streets: [[0, 1, 1], [2, 3, 1]] }, out: 0, why: 'No street leads out of the part of the town where 0 and 1 are.' },
  ],
  cases: [
    { name: 'One street', in: { n: 2, streets: [[1, 0, 1000]] } },
    { name: 'No streets', in: { n: 3, streets: [] } },
    { name: 'A quicker way is found later', in: { n: 5, streets: [[0, 1, 1], [0, 2, 1], [1, 3, 5], [2, 3, 5], [0, 3, 6], [1, 2, 1], [2, 4, 2], [4, 3, 2]] } },
    { name: 'Two forks one after the other', in: { n: 7, streets: [[0, 1, 2], [0, 2, 2], [1, 3, 2], [2, 3, 2], [3, 4, 1], [3, 5, 1], [4, 6, 1], [5, 6, 1]] } },
    { name: 'Few streets take longer', in: { n: 6, streets: [[0, 5, 9], [0, 1, 2], [1, 2, 2], [2, 5, 2], [0, 3, 3], [3, 4, 1], [4, 5, 2], [1, 4, 2]] } },
    { name: 'A dead end next to the way', in: { n: 6, streets: [[0, 1, 1], [1, 5, 4], [1, 2, 1], [2, 3, 1], [1, 4, 2], [4, 5, 2]] } },
    { name: 'Many streets at each crossing', in: { n: 9, streets: [[4, 2, 3], [8, 4, 1], [2, 0, 1], [6, 0, 2], [1, 8, 1], [3, 6, 2], [8, 5, 2], [2, 1, 2], [5, 7, 2], [0, 5, 2], [2, 5, 6], [8, 2, 4], [4, 1, 3], [0, 4, 3], [7, 2, 6]] } },
    { name: 'Fourteen forks: 16,384 ways', in: blocks(14, 2) },
    { name: 'Nine times three: 19,683 ways', in: blocks(9, 3) },
  ],
  large: [100, 2000],
  random(r, n = r.int(2, 7)) {
    if (n > 8) { const short = [1, 1, 1, 2]; return chessboard(n, () => r.pick(short)) }
    const streets = []
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (r.chance(0.6)) streets.push(r.chance(0.5) ? [a, b, (b - a) * 2 + r.int(-1, 1)] : [b, a, r.int(1, 6)])
    return { n, streets: r.shuffle(streets).slice(0, 11) }
  },
  worst: (n) => chessboard(n, () => 1),
  approaches: [{ code: { js: `
function shortestWays(n, streets) {
  const near = Array.from({ length: n }, () => []);
  for (const [a, b, minutes] of streets) {
    near[a].push([b, minutes]);
    near[b].push([a, minutes]);
  }

  const time = Array(n).fill(Infinity), ways = Array(n).fill(0);   //@ begin
  time[0] = 0;                                       //@ begin
  ways[0] = 1;                                       //@ begin
  const waiting = [[0, 0]];                          //@ begin
  while (waiting.length > 0) {
    const [t, x] = takeSmallest(waiting);            //@ take
    if (t > time[x]) continue;                       //@ old
    if (x === n - 1) return ways[x];                 //@ end
    for (const [y, minutes] of near[x]) {
      if (t + minutes < time[y]) {                   //@ quicker slower
        time[y] = t + minutes;                       //@ quicker
        ways[y] = ways[x];                           //@ quicker
        add(waiting, [time[y], y]);                  //@ quicker
      } else if (t + minutes === time[y]) {          //@ equal slower
        ways[y] = (ways[y] + ways[x]) % 10007;       //@ equal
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
