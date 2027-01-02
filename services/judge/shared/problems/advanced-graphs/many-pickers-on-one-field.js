// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
export default {
  level: 'very hard',
  sections: ['dp-grids', 'matrices'],
  call: {
    name: 'mostBerries',
    takes: {
      field: { type: 'int[][]', label: 'Berries on each bush', min: 0, max: 1000, least: 1, upTo: 50, most: 4 },
      pickers: { type: 'int', label: 'Pickers', min: 1, max: 10, most: 4 },
    },
    gives: 'int',
    valid({ field }) {
      if (!field[0].length || field.some((row) => row.length !== field[0].length)) return 'All rows of the field need the same number of bushes, at least one.'
      if (field[0].length > 50) return 'At most 50 bushes in a row, please.'
    },
  },
  examples: [
    { in: { field: [[9, 1, 0, 1], [6, 6, 9, 0], [5, 7, 0, 0], [4, 0, 0, 0]], pickers: 3 }, out: 47, why: 'One finds 9 + 1 + 6 + 9 = 25, one 6 + 5 + 7 = 18 and one the 4. If the first one took the best way of all, with 9 + 6 + 6 + 9 = 30, only 16 would be left for the others.' },
    { in: { field: [[2, 5, 1]], pickers: 3 }, out: 8, why: 'There is only one way. The first one picks all 2 + 5 + 1 berries, and the other two find nothing.' },
    { in: { field: [[3, 1], [7, 0], [2, 4]], pickers: 4 }, out: 17, why: 'Four pickers are more than enough for this small field. All berries come home.' },
  ],
  hidden: [
    { name: 'A single bush', in: { field: [[6]], pickers: 10 }, breaks: 'Counting for each picker alone. All ten come to the same bush, and its 6 berries are there once.', catches: ['Lets everybody pick the same bushes', 'Leaves out the first bush'] },
    { name: 'One picker alone', in: { field: [[1, 0, 3], [2, 9, 1], [0, 4, 0], [7, 0, 2]], pickers: 1 }, breaks: 'Taking the best bush of each diagonal. From the 9 you can go on to the 4, but not to the 7.', catches: ['Takes the best bushes of each diagonal'] },
    { name: 'The second door is the only one', in: { field: [[0, 2], [6, 6]], pickers: 1 }, breaks: 'Finishing off the bush with the shortest way so far. With lengths below 0 a longer way may become the shorter one later.', catches: ['Dijkstra straight on the negative lengths'] },
    { name: 'The first one spoils it', in: { field: [[0, 3, 2], [1, 7, 3]], pickers: 2 }, breaks: 'Sending the first one on his best way for good. He takes 3, 7 and 3, and then nobody gets both the 1 and the 2.', catches: ['Sends one after the other and changes nothing'] },
    { name: 'Three through one bush', in: { field: [[0, 1, 2], [1, 6, 0], [3, 0, 0]], pickers: 3 }, breaks: 'Allowing only one person per bush. Here a third one is needed, and there are only two bushes beside the first.', catches: ['Nobody may pass where somebody was'] },
    { name: 'The whole square', in: { field: [[0, 0, 5], [9, 7, 0], [8, 7, 3]], pickers: 3 }, breaks: 'Allowing only one person per bush. With passing, three pickers empty the whole field.', catches: ['Nobody may pass where somebody was'] },
    { name: 'Nothing to pick', in: { field: [[0, 0, 0], [0, 0, 0]], pickers: 2 }, breaks: 'Code that takes 0 for "never been here". All ways bring nothing, and the answer is 0.' },
    { name: 'Two good halves', in: { field: [[6, 0, 3, 1], [9, 0, 9, 0], [0, 0, 6, 0], [0, 4, 0, 0]], pickers: 2 }, breaks: 'Taking the best of each diagonal, and sending the first one for good. Two people get 37, neither 36 nor 38.', catches: ['Sends one after the other and changes nothing', 'Takes the best bushes of each diagonal'] },
    { name: 'Middle size, three pickers', size: 20, make: (r, n) => ({ field: r.list(n, () => r.ints(n, 0, 99)), pickers: 3 }), breaks: 'Sending one after the other. On a field of this size some bush is nearly always better left to somebody else.', catches: ['Sends one after the other and changes nothing'] },
    { name: 'Largest field, four pickers', size: 50, make: (r, n) => ({ field: r.list(n, () => r.ints(n, 0, 1000)), pickers: 4 }), breaks: 'Keeping a table of all ways to stand. On the long diagonals there are 292,825 of them, and 16 ways on from each.', catches: ['all-at-once'] },
    { name: 'Largest size, by chance', size: 50, make: (r, n) => ({ field: r.list(n, () => r.ints(n, 0, 1000)), pickers: 10 }), breaks: 'Keeping a table of all ways to stand, which is hopeless with ten people. And sending one after the other.', catches: ['all-at-once', 'Sends one after the other and changes nothing'] },
    { name: 'Largest size, full bushes', size: 50, make: (r, n) => ({ field: r.list(n, () => Array(n).fill(1000)), pickers: 10 }), want: ({ field }) => 1000 * upTo(2 * field.length - 1).reduce((s, d) => s + Math.min(10, d + 1, 2 * field.length - 1 - d), 0), breaks: 'Counting a bush twice. Ten people side by side pick at most ten full bushes with each step, and fewer near the corners.', catches: ['all-at-once', 'Lets everybody pick the same bushes'] },
    { name: 'Ten rows, ten pickers', size: 50, make: (r, n) => ({ field: r.list(Math.min(10, n), () => r.ints(n, 0, 1000)), pickers: 10 }), want: ({ field }) => field.flat().reduce((a, b) => a + b, 0), breaks: 'Forbidding to pass. Each one goes along his own row, and the whole field is empty afterwards. But all have to share the first column.', catches: ['all-at-once', 'Nobody may pass where somebody was'] },
  ],
  random(r, n) {
    if (n) { const side = Math.max(2, Math.floor(Math.sqrt(n))); return { field: r.list(side, () => r.ints(side, 0, 1000)), pickers: r.int(2, 3) } }
    const rows = r.int(1, 4), cols = r.int(1, 4)
    return { field: r.list(rows, () => r.list(cols, () => (r.chance(0.35) ? 0 : r.int(1, 9)))), pickers: r.int(1, 3) }
  },
  worst: (n) => ({ field: upTo(10).map((i) => upTo(Math.max(1, Math.floor(n / 10))).map((j) => (i * 389 + j * 617 + i * j * 53) % 1001)), pickers: 4 }),
  approaches: [{ code: { js: `
function mostBerries(field, pickers) {
  const rows = field.length, cols = field[0].length, count = 2 * rows * cols;
  const to = [], room = [], price = [], out = Array.from({ length: count }, () => []);

  function path(a, b, size, cost) {
    out[a].push(to.length);
    to.push(b); room.push(size); price.push(cost);
    out[b].push(to.length);
    to.push(a); room.push(0); price.push(-cost);
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const here = 2 * (r * cols + c);
      path(here, here + 1, 1, -field[r][c]);      //@ doors
      path(here, here + 1, pickers, 0);           //@ doors
      if (r + 1 < rows) path(here + 1, here + 2 * cols, pickers, 0);   //@ paths
      if (c + 1 < cols) path(here + 1, here + 2, pickers, 0);          //@ paths
    }
  }

  const far = Array(count).fill(Infinity);
  far[0] = 0;
  for (let x = 0; x < count; x++) {
    for (const e of out[x]) {
      if (room[e] && far[x] + price[e] < far[to[e]]) far[to[e]] = far[x] + price[e];
    }
  }

  let total = 0;
  for (let k = 0; k < pickers; k++) {
    const more = Array(count).fill(Infinity), came = Array(count).fill(-1), heap = [];
    more[0] = 0;
    push(heap, 0);
    while (heap.length) {                         //@ search
      const top = pop(heap), x = top % count, d = (top - x) / count;
      if (d > more[x]) continue;
      for (const e of out[x]) {
        const y = to[e], length = d + price[e] + far[x] - far[y];
        if (!room[e] || length >= more[y]) continue;
        more[y] = length;                         //@ reach
        came[y] = e;                              //@ reach
        push(heap, length * count + y);
      }
    }
    for (let x = 0; x < count; x++) far[x] += more[x];
    total -= far[count - 1];                      //@ add
    for (let x = count - 1; x > 0; x = to[came[x] ^ 1]) {   //@ send
      room[came[x]]--;                            //@ send
      room[came[x] ^ 1]++;                        //@ send
    }
  }
  return total;                                   //@ end
}

function push(heap, x) {
  let i = heap.push(x) - 1;
  while (i > 0 && heap[(i - 1) >> 1] > x) {
    heap[i] = heap[(i - 1) >> 1];
    i = (i - 1) >> 1;
  }
  heap[i] = x;
}

function pop(heap) {
  const top = heap[0], x = heap.pop(), size = heap.length;
  if (!size) return top;
  let i = 0;
  for (let k = 1; k < size; k = 2 * i + 1) {
    if (k + 1 < size && heap[k + 1] < heap[k]) k++;
    if (heap[k] >= x) break;
    heap[i] = heap[k];
    i = k;
  }
  heap[i] = x;
  return top;
}
` } }],
}
