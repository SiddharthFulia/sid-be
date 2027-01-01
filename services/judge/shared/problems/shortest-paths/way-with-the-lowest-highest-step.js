// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
export default {
  level: 'medium',
  sections: ['binary-search', 'matrices'],
  call: {
    name: 'smallestLimit',
    takes: { heights: { type: 'int[][]', label: 'Heights of the slabs in cm', min: 0, max: 1000, least: 1, upTo: 100, most: 5 } },
    gives: 'int',
    valid({ heights }) {
      if (!heights[0].length || heights.some((row) => row.length !== heights[0].length)) return 'All rows need the same number of slabs, at least one.'
      if (heights[0].length > 100) return 'At most 100 slabs in a row.'
    },
  },
  examples: [
    { in: { heights: [[2, 6, 6, 5], [4, 8, 5, 4], [4, 6, 1, 2]] }, out: 2, why: 'The winding way 2, 4, 4, 6, 8, 6, 6, 5, 4, 2 has no step above 2. Every shorter way has one of at least 3.' },
    { in: { heights: [[1, 4, 9], [3, 7, 5]] }, out: 3, why: 'Over 1, 4, 7, 5 the highest step is 3. Over 1, 3, 7, 5 it is 4.' },
    { in: { heights: [[7]] }, out: 0, why: 'The robot is there already, so it needs no step at all.' },
  ],
  cases: [
    { name: 'All slabs equally high', in: { heights: [[5, 5, 5], [5, 5, 5]] } },
    { name: 'A single row', in: { heights: [[3, 9, 8, 1, 2]] } },
    { name: 'Two slabs', in: { heights: [[0], [1000]] } },
    { name: 'A staircase of many small steps', in: { heights: [[1, 2, 3], [6, 5, 4], [7, 8, 9]] } },
    { name: 'Many small steps or a single high one', in: { heights: [[0, 3, 6, 9], [4, 9, 9, 12], [4, 4, 8, 15]] } },
    { name: 'The way has to go up and left', in: { heights: [[1, 9, 5, 5, 5], [1, 9, 5, 9, 5], [1, 1, 3, 9, 5], [9, 9, 9, 9, 6]] } },
    { name: 'The last step is the highest', in: { heights: [[1, 1, 1], [1, 1, 1], [1, 1, 8]] } },
    { name: 'Many slabs waiting at the same time', in: { heights: [[6, 1, 9, 9, 5], [2, 4, 2, 0, 8], [1, 1, 1, 8, 8], [8, 3, 5, 4, 8]] } },
    { name: 'A low first step into a trap', in: { heights: [[5, 5, 5], [7, 9, 1], [8, 8, 9]] } },
  ],
  large: [30, 100],
  random(r, n) {
    const rows = n ?? r.int(1, 4), cols = n ?? r.int(1, 4), top = n ? 1000 : 12
    return { heights: r.list(rows, () => r.list(cols, () => r.int(0, top))) }
  },
  worst: (n) => ({ heights: Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => (r === n - 1 && c === n - 1 ? 1000 : (r + c) % 2))) }),
  approaches: [{ code: { js: `
function smallestLimit(heights) {
  const rows = heights.length, cols = heights[0].length;
  const best = heights.map(() => Array(cols).fill(Infinity));
  best[0][0] = 0;                                                     //@ begin
  const waiting = [[0, 0, 0]];                                        //@ begin
  while (true) {
    const [limit, r, c] = takeSmallest(waiting);                      //@ take
    if (r === rows - 1 && c === cols - 1) return limit;               //@ found
    if (limit > best[r][c]) continue;                                 //@ old
    for (const [y, x] of [[r - 1, c], [r, c + 1], [r + 1, c], [r, c - 1]]) {
      if (y < 0 || y >= rows || x < 0 || x >= cols) continue;
      const need = Math.max(limit, Math.abs(heights[y][x] - heights[r][c])); //@ take
      if (need < best[y][x]) {                                        //@ take
        best[y][x] = need;                                            //@ take
        add(waiting, [need, y, x]);                                   //@ take
      }
    }
  }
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
