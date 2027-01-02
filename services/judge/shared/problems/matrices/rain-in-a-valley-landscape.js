// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const rolled = (r, rows, cols, low, high) => range(0, rows).map(() => range(0, cols).map(() => r.int(low, high)))
const ditch = (r, n) => {
  const last = n % 2 ? n - 2 : n - 3, rest = range(0, n).map(() => range(0, n).map(() => 0))
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < n; k++) {
      const gap = i % 2 === 0 && i > 0 && i < last && k === ((i >> 1) % 2 ? n - 2 : 1)
      rest[i][k] = gap || (i % 2 && i <= last && k > 0 && k < n - 1) ? r.int(0, 1000) : 1e9 - r.int(0, 1000)
    }
  }
  rest[last][((last + 1) >> 1) % 2 ? n - 1 : 0] = 7
  return rest
}
export default {
  level: 'hard',
  sections: ['heaps', 'graph-search'],
  call: {
    name: 'waterLeft',
    takes: { heights: { type: 'int[][]', label: 'Heights', min: 0, max: 1000000000, least: 1, upTo: 500, most: 6 } },
    gives: 'long',
    valid({ heights }) {
      const cols = heights[0].length
      if (!cols || heights.some((row) => row.length !== cols)) return 'Heights: all rows need the same number of fields, at least one.'
      if (cols > 500) return 'Heights: at most 500 fields in a row.'
    },
  },
  examples: [
    { in: { heights: [[1, 6, 4, 6, 6, 4], [5, 1, 2, 9, 1, 7], [3, 5, 2, 1, 6, 4], [7, 7, 7, 7, 6, 4]] }, out: 15, why: 'There are two lakes. The one with four fields stands at 4 metres, because it runs out over the 4 in the first row, and holds 3 + 2 + 2 + 3. The small one on the right stands at 6 and holds 5.' },
    { in: { heights: [[9, 2, 9]] }, out: 0, why: 'In a single row every field lies at the edge of the map, so all water runs off.' },
    { in: { heights: [[3, 8, 8], [8, 5, 8], [8, 8, 8]] }, out: 3, why: 'The low corner does not help the water, because it does not flow across a corner.' },
  ],
  hidden: [
    { name: 'A single field', in: { heights: [[12]] }, breaks: 'Expecting a field that is not at the edge. Here is none, and nothing stays.' },
    { name: 'One column', in: { heights: [[6], [1], [7], [3], [5]] }, breaks: 'Treating the column like a row of bars. Water in it runs off to the left and right.' },
    { name: 'Two rows', in: { heights: [[9, 0, 9, 0, 9], [9, 9, 0, 9, 9]] }, breaks: 'Filling fields at the edge. With two rows every field lies there.' },
    { name: 'Low corners', in: { heights: [[2, 9, 9, 1], [9, 4, 6, 9], [1, 9, 9, 3]] }, breaks: 'Letting water run off across a corner. Both fields inside touch low ground only there.', catches: ['Lets water run across corners'] },
    { name: 'A threshold and a hole behind it', in: { heights: [[8, 8, 8, 8, 8], [6, 2, 4, 1, 8], [8, 8, 8, 8, 8]] }, breaks: 'Going on with the height of the ground instead of the water. Behind the 2 the level is still 6.', catches: ['Goes on with the ground instead of the water'] },
    { name: 'The way out turns twice', in: { heights: [[9, 9, 9, 9, 9], [9, 1, 9, 1, 2], [9, 1, 1, 1, 9], [9, 9, 9, 9, 9]] }, breaks: 'Looking only along the row and the column. From the left arm nothing but 9 is in sight, but the water runs off around two corners.', catches: ['Looks only along row and column'] },
    { name: 'There and back again', in: { heights: [[8, 8, 8, 8, 8], [8, 2, 0, 1, 4], [8, 1, 8, 8, 8], [8, 0, 2, 1, 8], [8, 8, 8, 8, 8]] }, breaks: 'One sweep from the top left and one from the lower right. The way out goes left, up and left again, so the last arm needs a third one.', catches: ['Sweeps only twice', 'Looks only along row and column'] },
    { name: 'The low rim comes last', in: { heights: [[9, 9, 9, 9], [9, 3, 2, 9], [9, 4, 3, 9], [9, 9, 5, 9]] }, breaks: 'Going inwards from all sides at once. The first field of the rim that arrives need not be the lowest one.', catches: ['Takes the rim in the order it came'] },
    { name: 'A ditch that winds', size: 13, make: (r, n) => ({ heights: ditch(r, n) }), breaks: 'Two sweeps, one from each end, as for a row of bars. At each bend of the ditch the news goes the other way.', catches: ['Sweeps only twice', 'Looks only along row and column'] },
    { name: 'Forty rows by chance', size: 40, make: (r, n) => ({ heights: rolled(r, n, n, 0, 99) }), breaks: 'Taking each field inside for a lake of its own. Most lakes here have many fields and a rim that is far away.', catches: ['Takes the rim in the order it came', 'Goes on with the ground instead of the water'] },
    { name: 'Three rows, very wide', size: 500, make: (r, n) => ({ heights: rolled(r, 3, n, 0, 1000000000) }), breaks: 'Mixing up rows and columns when a place is packed into one number.' },
    { name: 'Four hundred rows by chance', size: 400, make: 'random', breaks: 'Looking for the smallest field of the rim one by one. It has thousands of fields, and that is needed 160,000 times.', catches: ['sink-until-nothing-changes: python', 'Takes the rim in the order it came'] },
    { name: 'Largest size, one deep basin', size: 500, make: 'worst', want: ({ heights }) => Math.max(0, heights.length - 2) ** 2 * 1000000000, breaks: 'Adding up in 32 bits. Every field inside holds a billion cubic metres.', catches: ['Adds up in 32 bits'] },
    { name: 'Largest size, a winding ditch', size: 499, make: (r, n) => ({ heights: ditch(r, n) }), breaks: 'Letting the water sink round by round. In half of the ditch the news moves on by only one field each time.', catches: ['sink-until-nothing-changes', 'Sweeps only twice'] },
  ],
  random(r, n) {
    if (n) return { heights: rolled(r, n, n, 0, 1000000000) }
    return { heights: rolled(r, r.int(1, 6), r.int(1, 6), 0, r.pick([3, 9, 20])) }
  },
  worst: (n) => ({ heights: range(0, n).map((r) => range(0, n).map((c) => (r && c && r < n - 1 && c < n - 1 ? 0 : 1000000000))) }),
  approaches: [{ code: { js: `
// A heap of numbers, the smallest one on top
function push(heap, x) {
  let i = heap.length;
  while (i > 0 && heap[(i - 1) >> 1] > x) {
    heap[i] = heap[(i - 1) >> 1];
    i = (i - 1) >> 1;
  }
  heap[i] = x;
}

function pop(heap) {
  const top = heap[0], x = heap.pop();
  let i = 0;
  while (2 * i + 1 < heap.length) {
    let k = 2 * i + 1;
    if (k + 1 < heap.length && heap[k + 1] < heap[k]) k++;
    if (heap[k] >= x) break;
    heap[i] = heap[k];
    i = k;
  }
  if (heap.length) heap[i] = x;
  return top;
}

function waterLeft(heights) {
  const rows = heights.length, cols = heights[0].length, cells = rows * cols;
  const rim = [], seen = new Uint8Array(cells);      //@ edge
  for (let r = 0; r < rows; r++) {                   //@ edge
    for (let c = 0; c < cols; c++) {                 //@ edge
      if (r > 0 && c > 0 && r < rows - 1 && c < cols - 1) continue;        //@ edge
      push(rim, heights[r][c] * cells + r * cols + c);             // level and place in one
      seen[r * cols + c] = 1;                        //@ edge
    }
  }
  let total = 0;
  while (rim.length) {
    const x = pop(rim), place = x % cells, level = (x - place) / cells;    //@ pop
    const c = place % cols, r = (place - c) / cols;  //@ pop
    for (const [i, k] of [[r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]]) {       //@ look
      if (i < 0 || k < 0 || i >= rows || k >= cols || seen[i * cols + k]) continue;        //@ look
      seen[i * cols + k] = 1;                        //@ look
      let h = heights[i][k];                         //@ look
      if (h < level) {
        total += level - h;                          //@ fill
        h = level;                                   //@ fill
      }
      push(rim, h * cells + i * cols + k);           //@ push
    }
  }
  return total;                                      //@ end
}
` } }],
}
