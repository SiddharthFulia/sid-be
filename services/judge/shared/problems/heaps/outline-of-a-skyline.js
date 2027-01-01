// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['geometry'],
  call: {
    name: 'skyline',
    takes: { buildings: { type: 'int[][]', label: 'Buildings: left, right, height', min: 0, max: 1000000000, least: 1, upTo: 50000, most: 5 } },
    gives: 'int[][]',
    valid({ buildings }) {
      for (const b of buildings) {
        if (b.length !== 3) return `[${b.join(', ')}] is no building. Write left, right and height.`
        if (b[0] >= b[1]) return `[${b.join(', ')}]: the right side has to lie behind the left one.`
        if (b[2] < 1) return `[${b.join(', ')}]: a building is at least 1 tall.`
      }
    },
  },
  examples: [
    { in: { buildings: [[1, 5, 3], [3, 9, 6], [4, 7, 2], [8, 12, 4], [14, 16, 4]] }, out: [[1, 3], [3, 6], [9, 4], [12, 0], [14, 4], [16, 0]], why: 'The third building is hidden completely. At 9 the tall one ends and the fourth one shows behind it. From 12 to 14 there is only sky.' },
    { in: { buildings: [[2, 5, 3], [0, 2, 3]] }, out: [[0, 3], [5, 0]], why: 'Two houses of the same height stand wall to wall. At 2 nothing changes for the eye.' },
    { in: { buildings: [[1, 4, 2], [1, 3, 5]] }, out: [[1, 5], [3, 2], [4, 0]], why: 'Both begin at 1. One place has one new height, and that is the larger one, 5.' },
  ],
  cases: [
    { name: 'One building', in: { buildings: [[3, 8, 7]] } },
    { name: 'Twice the same building', in: { buildings: [[2, 6, 4], [2, 6, 4]] } },
    { name: 'A tower on a wide hall', in: { buildings: [[0, 10, 2], [4, 6, 9]] } },
    { name: 'A gap between two', in: { buildings: [[6, 8, 1], [1, 3, 5]] } },
    { name: 'Stairs up and down', in: { buildings: [[1, 9, 1], [2, 8, 2], [3, 7, 3], [4, 6, 4]] } },
    { name: 'All end at the same place', in: { buildings: [[1, 7, 2], [3, 7, 5], [5, 7, 3]] } },
    { name: 'A tall one hides several edges', in: { buildings: [[0, 9, 8], [1, 3, 4], [2, 5, 6], [7, 12, 5]] } },
    { name: 'Three of the same height in a chain', in: { buildings: [[0, 4, 3], [3, 6, 3], [6, 9, 3]] } },
    { name: 'As far and as tall as possible', in: { buildings: [[0, 1000000000, 1], [999999999, 1000000000, 1000000000]] } },
  ],
  large: [2000, 50000],
  random(r, n = null) {
    if (n) return { buildings: r.list(n, () => { const l = r.int(0, 8 * n); return [l, l + r.int(1, 60), r.int(1, 999)] }) }
    return { buildings: r.list(r.int(1, 5), () => { const l = r.int(0, 9); return [l, l + r.int(1, 6), r.int(1, 5)] }) }
  },
  worst: (n) => ({ buildings: range(0, n).map((i) => [i, 2 * n - i, i + 1]) }),
  approaches: [{ code: { js: `
function skyline(buildings) {
  const waiting = [...buildings].sort((a, b) => a[0] - b[0]);     //@ sort
  const edges = new Set();
  for (const [left, right] of buildings) edges.add(left).add(right);
  const places = [...edges].sort((a, b) => a - b);                //@ sort
  const heap = [], outline = [];
  let entered = 0, height = 0;
  for (const x of places) {
    while (entered < waiting.length && waiting[entered][0] === x) {   //@ enter
      push(heap, waiting[entered++]);                             //@ enter
    }
    while (heap.length && heap[0][1] <= x) pop(heap);             //@ leave stays
    const tallest = heap.length ? heap[0][2] : 0;
    if (tallest !== height) {                                     //@ write
      height = tallest;                                           //@ write
      outline.push([x, height]);                                  //@ write
    }
  }
  return outline;                                                 //@ end
}

function push(heap, x) {
  let i = heap.push(x) - 1;
  while (i > 0 && heap[i][2] > heap[(i - 1) >> 1][2]) {
    const up = (i - 1) >> 1;
    [heap[i], heap[up]] = [heap[up], heap[i]];
    i = up;
  }
}

function pop(heap) {
  const top = heap[0], last = heap.pop();
  if (!heap.length) return top;
  heap[0] = last;
  let i = 0;
  while (true) {
    let child = 2 * i + 1;
    if (child + 1 < heap.length && heap[child + 1][2] > heap[child][2]) child++;
    if (child >= heap.length || heap[child][2] <= heap[i][2]) return top;
    [heap[i], heap[child]] = [heap[child], heap[i]];
    i = child;
  }
}
` } }],
}
