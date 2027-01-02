// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = ([x, y]) => `(${x}, ${y})`
export default {
  level: 'hard',
  sections: ['heaps', 'geometry'],
  call: {
    name: 'fewerPoints',
    takes: {
      points: { type: 'int[][]', label: 'Points (x, y)', min: -1000000, max: 1000000, least: 2, upTo: 100000, most: 8 },
      k: { type: 'int', label: 'Points that stay', min: 2, max: 100000 },
    },
    gives: 'int[][]',
    valid({ points, k }) {
      if (points.some((p) => p.length !== 2)) return 'Each point needs two numbers, such as [4, 7].'
      if (k > points.length) return `There are only ${points.length} points, so k can be ${points.length} at most.`
    },
  },
  examples: [
    { in: { points: [[0, 1], [2, 2], [3, 0], [5, 4], [6, 0], [10, 4], [8, 7], [11, 6]], k: 4 }, out: [[0, 1], [3, 0], [6, 0], [11, 6]], why: 'Out go (2, 2), then (8, 7). Now (10, 4) lies close to the straight line from (6, 0) to (11, 6), and its triangle is the smallest. The last one to go is (5, 4).' },
    { in: { points: [[0, 0], [2, 3], [4, 0], [6, 3], [8, 0]], k: 4 }, out: [[0, 0], [4, 0], [6, 3], [8, 0]], why: 'All three triangles are equally large. So the first of the three points goes.' },
    { in: { points: [[5, 1], [2, 9], [-3, 4]], k: 2 }, out: [[5, 1], [-3, 4]], why: 'The two ends always stay, and here nothing else does.' },
    { in: { points: [[7, 7], [1, 2]], k: 2 }, out: [[7, 7], [1, 2]], why: 'Both points are ends. There is no triangle, and nothing has to go.' },
  ],
  hidden: [
    { name: 'Half of an odd number', in: { points: [[2, 2], [4, 1], [5, 2], [6, 1], [10, 1]], k: 4 }, breaks: 'Dividing by two in whole numbers. Twice the areas are 3, 2 and 4, so (5, 2) goes. Cut in half, 3 and 2 both become 1.', catches: ['Halves the areas and cuts off the rest'] },
    { name: 'All of them stay', in: { points: [[1, 1], [2, 6], [3, 3], [9, 2]], k: 4 }, breaks: 'Taking out one point before looking at k.' },
    { name: 'The neighbour grows', in: { points: [[0, 0], [1, 3], [2, 5], [6, 3], [9, 5], [12, 0]], k: 4 }, breaks: 'Deciding by the triangles of the beginning. When (1, 3) has gone, the triangle at (2, 5) is much larger than before.', catches: ['Sorts the triangles once'] },
    { name: 'The neighbour on the left shrinks', in: { points: [[0, 0], [5, 4], [9, 8], [10, 2], [14, 9], [19, 3]], k: 3 }, breaks: 'Measuring only the neighbour behind the point again. The one before it has a new triangle as well.', catches: ['Renews only the neighbour behind'] },
    { name: 'To the left and to the right', in: { points: [[0, 5], [3, 0], [6, 5], [9, 9], [12, 4], [15, 5]], k: 4 }, breaks: 'Comparing areas with a sign. A turn to the other side makes the number negative, but the triangle is not small.', catches: ['Compares areas with their sign'] },
    { name: 'A straight piece', in: { points: [[0, 0], [2, 1], [4, 2], [6, 3], [7, 9], [8, 0]], k: 4 }, breaks: 'Skipping triangles of size 0, or taking the ends for such a triangle. The points on the straight piece go first.', catches: ['Gives the ends a triangle of size 0'] },
    { name: 'Equal ones after a change', in: { points: [[0, 0], [1, 2], [2, 0], [3, 2], [4, 0], [5, 2], [6, 0]], k: 4 }, breaks: 'Taking any of several equal triangles. It has to be the first one in the line, also when its size is new.', catches: ['Takes the last of several equal ones'] },
    { name: 'An entry that is out of date', in: { points: [[0, 7], [2, 5], [3, 7], [5, 2], [6, 7], [11, 3]], k: 3 }, breaks: 'Believing each entry of the heap whose point is still there. The size in it can be one from before.', catches: ['Believes entries that are out of date'] },
    { name: 'Equal ones, far apart', in: { points: [[0, 1000000], [-999999, -999999], [-1000000, -999999], [999999, 0], [0, 0], [0, -1000000]], k: 3 }, breaks: 'Size and place put together into one number for the heap. In JavaScript it goes beyond 2^53 here, and the place is lost. Products in 32 bits fail too.', catches: ['Multiplies in 32 bits'] },
    { name: 'A product that turns into 0', in: { points: [[0, 0], [65536, 1], [0, 65536], [3, 9], [5, 5]], k: 4 }, breaks: 'Twice the triangle at (65536, 1) is 4,294,967,296. In 32 bits nothing is left of it, and the point seems to lie on a straight line.', catches: ['Multiplies in 32 bits'] },
    { name: 'A thousand points by chance', size: 1000, make: (r, n) => ({ points: range(0, n).map((i) => [i, r.int(0, 9)]), k: Math.max(2, n >> 1) }), breaks: 'Any slip in a long run in which half of the points go. The triangles are small, so many of them are equal or differ by 1.', catches: ['Halves the areas and cuts off the rest', 'Sorts the triangles once', 'Believes entries that are out of date'] },
    { name: 'Largest size, only the ends stay', size: 100000, make: 'worst', want: ({ points }) => [points[0], points[points.length - 1]], breaks: 'Measuring every triangle again for each point that goes. That happens 99,998 times here.', catches: ['measure-all-again'] },
    { name: 'Largest size, half of them go', size: 100000, make: 'random', breaks: 'Searching the smallest triangle by looking at all. Even if you note the sizes, each round has to read them all.', catches: ['measure-all-again', 'Sorts the triangles once'] },
    { name: 'Largest size, teeth of a saw', size: 100000, make: (r, n) => ({ points: range(0, n).map((i) => [i, i % 2 ? r.pick([3, 3, 3, 4]) : 0]), k: Math.max(2, Math.floor(n / 3)) }), breaks: 'Mixing up the order of equal sizes. At the beginning twice the triangles are only 6, 7 or 8.', catches: ['Halves the areas and cuts off the rest', 'measure-all-again', 'Takes the last of several equal ones'] },
    { name: 'Largest size, as far apart as allowed', size: 100000, make: (r, n) => ({ points: range(0, n).map((i) => [i % 2 ? 1000000 - r.int(0, 999) : r.int(0, 999) - 1000000, r.int(-1000000, 1000000)]), k: Math.max(2, n >> 2) }), breaks: 'Sizes of up to 4,000,000,000,000, where the numbers of 32 bits end at about 2 billion.', catches: ['measure-all-again', 'Multiplies in 32 bits'] },
  ],
  random(r, n = r.int(2, 8)) {
    const many = n > 8
    return { points: range(0, n).map((i) => (many ? [Math.round((2000000 * i) / n) - 1000000 + r.int(0, 20), r.int(-30000, 30000)] : [r.int(0, 9), r.int(0, 9)])), k: many ? Math.max(2, n >> 1) : r.int(2, n) }
  },
  worst: (n) => ({ points: range(0, n).map((i) => [8 * i, (i * 7919) % 10007]), k: 2 }),
  approaches: [{ code: { js: `
class Heap {
  constructor() { this.cells = []; }
  less(a, b) { return a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]); }
  push(entry) {
    const cells = this.cells;
    let at = cells.length;
    while (at > 0 && this.less(entry, cells[(at - 1) >> 1])) {
      cells[at] = cells[(at - 1) >> 1];
      at = (at - 1) >> 1;
    }
    cells[at] = entry;
  }
  pop() {
    const cells = this.cells, top = cells[0], last = cells.pop();
    if (cells.length === 0) return top;
    let at = 0;
    for (let down = 1; down < cells.length; down = 2 * at + 1) {
      if (down + 1 < cells.length && this.less(cells[down + 1], cells[down])) down++;
      if (!this.less(cells[down], last)) break;
      cells[at] = cells[down];
      at = down;
    }
    cells[at] = last;
    return top;
  }
}

function fewerPoints(points, k) {
  const n = points.length, triangle = Array(n).fill(0), heap = new Heap();
  const before = points.map((_, i) => i - 1);  //@ begin
  const behind = points.map((_, i) => i + 1);  //@ begin
  function measure(i) {
    const [ax, ay] = points[before[i]], [bx, by] = points[i], [cx, cy] = points[behind[i]];
    return Math.abs((bx - ax) * (cy - ay) - (cx - ax) * (by - ay));
  }
  for (let i = 1; i < n - 1; i++) {
    triangle[i] = measure(i);                  //@ begin
    heap.push([triangle[i], i]);               //@ begin
  }
  let left = n;
  while (left > k) {
    const [size, i] = heap.pop();              //@ pop
    if (size !== triangle[i]) continue;        //@ old
    triangle[i] = -1;                          //@ take
    left--;                                    //@ take
    const a = before[i], b = behind[i];        //@ take
    behind[a] = b;                             //@ take
    before[b] = a;                             //@ take
    for (const j of [a, b]) {
      if (j === 0 || j === n - 1) continue;
      triangle[j] = measure(j);                //@ renew
      heap.push([triangle[j], j]);             //@ renew
    }
  }
  const line = [];
  for (let i = 0; i < n; i = behind[i]) line.push(points[i]);   //@ end
  return line;                                 //@ end
}
` } }],
}
