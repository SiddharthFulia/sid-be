// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const total = (counts, codes) => counts.reduce((sum, c, i) => sum + c * codes[i].length, 0)
function fewestBits(counts) {
  if (counts.length === 1) return counts[0]
  const plain = [...counts].sort((a, b) => a - b), sums = []
  let i = 0, j = 0, bits = 0
  const next = () => (j >= sums.length || (i < plain.length && plain[i] <= sums[j]) ? plain[i++] : sums[j++])
  for (let k = 1; k < counts.length; k++) { const s = next() + next(); bits += s; sums.push(s) }
  return bits
}
export default {
  level: 'medium',
  sections: ['heaps'],
  call: {
    name: 'shortestCodes',
    takes: { counts: { type: 'int[]', label: 'How often each sign occurs', min: 1, max: 100000, least: 1, upTo: 10000, most: 6 } },
    gives: 'string[]',
  },
  same(got, want, { counts }) {
    if (!Array.isArray(got) || got.length !== counts.length || got.some((c) => typeof c !== 'string' || !/^[01]+$/.test(c))) return false
    const sorted = [...got].sort()
    return sorted.every((c, i) => !i || !c.startsWith(sorted[i - 1])) && total(counts, got) === fewestBits(counts)
  },
  examples: [
    { in: { counts: [6, 14, 4, 7, 5] }, out: ['110', '0', '100', '111', '101'], why: 'The sign that occurs 14 times gets one bit, the others three. That makes 14 + 3 · 22 = 80 bits.' },
    { in: { counts: [3, 1, 1] }, out: ['1', '00', '01'], why: 'One bit for the frequent sign and two for the others, 3 + 2 + 2 = 7 bits. With 0 and 1 swapped it is just as good.' },
    { in: { counts: [7] }, out: ['0'], why: 'A single sign needs a bit as well, otherwise nobody could count how often it was sent.' },
  ],
  cases: [
    { name: 'Only one sign, very often', in: { counts: [100000] } },
    { name: 'One sign, once', in: { counts: [1] } },
    { name: 'Two signs', in: { counts: [1, 9] } },
    { name: 'All equally often, a power of two', in: { counts: [5, 5, 5, 5] } },
    { name: 'All equally often, five signs', in: { counts: [2, 2, 2, 2, 2] } },
    { name: 'Each as often as all rarer ones', in: { counts: [1, 1, 2, 4, 8, 16] } },
    { name: 'A joint is smaller than the next sign', in: { counts: [12, 2, 3, 11, 10] } },
    { name: 'One in the middle stands out', in: { counts: [7, 6, 16, 4, 8] } },
    { name: 'Twenty signs', in: { counts: [31, 2, 8, 19, 5, 1, 44, 3, 12, 7, 26, 4, 9, 1, 60, 17, 6, 2, 38, 11] } },
  ],
  large: [500, 10000],
  random(r, n = null) {
    if (n) return { counts: r.ints(n, 1, 100000) }
    return { counts: r.ints(r.int(1, 6), 1, r.pick([4, 16])) }
  },
  worst: (n) => ({ counts: range(0, n).map((i) => 1 + ((i * 7919) % 99991)) }),
  approaches: [{ code: { js: `
function shortestCodes(counts) {
  const n = counts.length;
  if (n === 1) return ['0'];                            //@ alone
  const parent = [], bit = [], heap = [];
  counts.forEach((count, i) => push(heap, [count, i]));       //@ fill
  for (let node = n; node < 2 * n - 1; node++) {
    const [first, a] = pop(heap);                       //@ take
    const [second, b] = pop(heap);                      //@ take
    parent[a] = parent[b] = node;                       //@ join
    bit[a] = '0';                                       //@ join
    bit[b] = '1';                                       //@ join
    push(heap, [first + second, node]);                 //@ join
  }
  const codes = new Array(2 * n - 1).fill('');
  for (let node = 2 * n - 3; node >= 0; node--) {       //@ read
    codes[node] = codes[parent[node]] + bit[node];      //@ read
  }
  return codes.slice(0, n);                             //@ read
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
