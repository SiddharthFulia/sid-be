// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const rising = (list) => list.sort((a, b) => a - b)
const grow = (r, n) => { let x = 0; return range(0, n).map(() => (x += r.int(0, 9000))) }
export default {
  level: 'medium',
  call: {
    name: 'cheapestMenus',
    takes: {
      starters: { type: 'int[]', label: 'Starters', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 5 },
      mains: { type: 'int[]', label: 'Main courses', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 4 },
      k: { type: 'int', label: 'How many, k', min: 1, max: 10000 },
    },
    gives: 'int[]',
    valid({ starters, mains, k }) {
      for (const [name, list] of [['Starters', starters], ['Main courses', mains]]) if (list.some((x, i) => i && x < list[i - 1])) return `${name}: write the prices in rising order.`
      if (k > starters.length * mains.length) return `k: there are only ${starters.length * mains.length} menus.`
    },
  },
  examples: [
    { in: { starters: [3, 4, 8, 9], mains: [5, 7, 10], k: 6 }, out: [8, 9, 10, 11, 13, 13], why: 'The first four are 3 + 5, 4 + 5, 3 + 7 and 4 + 7. Then two menus cost 13: 3 + 10 and 8 + 5.' },
    { in: { starters: [1, 2, 3], mains: [20, 40], k: 3 }, out: [21, 22, 23], why: 'All three take the same main course. The other one is dearer with any starter.' },
    { in: { starters: [2, 2], mains: [6, 6, 7], k: 5 }, out: [8, 8, 8, 8, 9], why: 'Two starters for 2 and two mains for 6 make four different menus for 8.' },
  ],
  cases: [
    { name: 'One menu', in: { starters: [4], mains: [9], k: 1 } },
    { name: 'All menus', in: { starters: [1, 5], mains: [2, 3], k: 4 } },
    { name: 'Only one starter', in: { starters: [6], mains: [1, 4, 4, 8], k: 3 } },
    { name: 'Only one main course', in: { starters: [2, 3, 9], mains: [7], k: 3 } },
    { name: 'All prices the same', in: { starters: [5, 5, 5], mains: [5, 5], k: 4 } },
    { name: 'The first starter with everything', in: { starters: [0, 100], mains: [1, 2, 3, 4], k: 4 } },
    { name: 'The next one lies across the corner', in: { starters: [1, 2, 9], mains: [1, 2, 9], k: 4 } },
    { name: 'Many rows open at once', in: { starters: [1, 3, 4, 6, 7, 9], mains: [2, 8, 9, 11, 15], k: 20 } },
    { name: 'Largest prices', in: { starters: [999999999, 1000000000], mains: [0, 1000000000], k: 4 } },
  ],
  large: [3000, 100000],
  random(r, n = null) {
    if (n) { const m = Math.min(n, 40); return { starters: grow(r, n), mains: grow(r, m), k: Math.min(10000, n * m) } }
    const a = rising(r.ints(r.int(1, 5), 0, 12)), b = rising(r.ints(r.int(1, 4), 0, 12))
    return { starters: a, mains: b, k: r.int(1, Math.min(9, a.length * b.length)) }
  },
  worst(n) {
    const few = Math.min(n, Math.floor(12000000 / n)), list = range(0, n).map((i) => i * 7)
    return { starters: list.slice(0, few), mains: list, k: Math.min(10000, n) }
  },
  approaches: [{ code: { js: `
function cheapestMenus(starters, mains, k) {
  const heap = [[starters[0] + mains[0], 0, 0]], answer = [];   //@ start
  while (answer.length < k) {
    const [sum, i, j] = pop(heap);                          //@ take
    answer.push(sum);                                       //@ take
    if (j + 1 < mains.length) {                             //@ right
      push(heap, [starters[i] + mains[j + 1], i, j + 1]);   //@ right
    }
    if (j === 0 && i + 1 < starters.length) {               //@ below
      push(heap, [starters[i + 1] + mains[0], i + 1, 0]);   //@ below
    }
  }
  return answer;
}

function push(heap, x) {
  let i = heap.push(x) - 1;
  while (i > 0 && heap[i][0] < heap[(i - 1) >> 1][0]) {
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
    if (child + 1 < heap.length && heap[child + 1][0] < heap[child][0]) child++;
    if (child >= heap.length || heap[child][0] >= heap[i][0]) return top;
    [heap[i], heap[child]] = [heap[child], heap[i]];
    i = child;
  }
}
` } }],
}
