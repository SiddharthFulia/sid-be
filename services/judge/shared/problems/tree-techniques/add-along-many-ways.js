// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  call: {
    name: 'signatures',
    takes: {
      inward: { type: 'int[]', label: 'Trail towards hut 0', min: -1, max: 29999, least: 1, upTo: 30000, most: 8 },
      walks: { type: 'int[][]', label: 'Walks: from, to, people', min: 0, max: 29999, least: 1, upTo: 30000, most: 4 },
    },
    gives: 'int[]',
    valid({ inward, walks }) {
      if (inward[0] !== -1) return 'Hut 0 has no trail further in, so its entry is -1.'
      const odd = inward.findIndex((p, i) => i && (p < 0 || p >= i))
      if (odd > 0) return `The trail from hut ${odd} has to lead to a hut with a smaller number, 0 to ${odd - 1}.`
      if (walks.some((w) => w.length !== 3)) return 'Each walk needs three numbers: from, to and people.'
      if (walks.some(([a, b]) => a >= inward.length || b >= inward.length)) return `Walks: the last hut is number ${inward.length - 1}.`
      if (walks.some((w) => w[2] < 1 || w[2] > 10000)) return 'A group has 1 to 10,000 people.'
      return undefined
    },
  },
  examples: [
    { in: { inward: [-1, 0, 0, 1, 1, 2, 4, 4], walks: [[6, 3, 2], [5, 7, 1], [4, 6, 3]] }, out: [1, 3, 1, 2, 6, 1, 5, 1], why: 'The first group goes from 6 over 4 and 1 to 3, the second from 5 over 2, 0, 1 and 4 to 7, the third from 4 straight to 6. All three pass hut 4, so its book has 2 + 1 + 3 = 6 signatures.' },
    { in: { inward: [-1, 0, 1, 2], walks: [[0, 3, 10], [2, 2, 5]] }, out: [10, 10, 15, 10], why: 'The second group stayed in hut 2. Its 5 people signed there once.' },
    { in: { inward: [-1, 0, 0], walks: [[1, 2, 4], [2, 1, 6]] }, out: [10, 10, 10], why: 'Both groups pass all three huts, in opposite directions.' },
  ],
  cases: [
    { name: 'One hut', in: { inward: [-1], walks: [[0, 0, 10000]] } },
    { name: 'Nobody leaves the hut', in: { inward: [-1, 0, 0, 1], walks: [[3, 3, 2], [0, 0, 5], [1, 1, 1]] } },
    { name: 'The ways meet in hut 0', in: { inward: [-1, 0, 0, 1, 2], walks: [[3, 4, 7], [4, 1, 2]] } },
    { name: 'One end lies on the way of the other', in: { inward: [-1, 0, 1, 2, 3], walks: [[1, 4, 3], [3, 2, 4]] } },
    { name: 'The same walk four times', in: { inward: [-1, 0, 1, 1], walks: [[2, 3, 1], [2, 3, 1], [3, 2, 1], [2, 3, 1]] } },
    { name: 'All huts around hut 0', in: { inward: [-1, 0, 0, 0, 0], walks: [[1, 2, 5], [3, 4, 6], [1, 0, 7]] } },
    { name: 'A long arm and short sides', in: { inward: [-1, 0, 1, 2, 0, 1, 2, 3], walks: [[7, 4, 1], [5, 6, 2], [6, 7, 3], [0, 3, 4]] } },
  ],
  large: [1000, 30000],
  random(r, n) {
    const count = n === undefined ? r.int(1, 8) : n, near = r.chance(0.5)
    return {
      inward: r.list(count, (i) => (i ? r.int(near ? Math.max(0, i - 3) : 0, i - 1) : -1)),
      walks: r.list(n === undefined ? r.int(1, 4) : n, () => [r.int(0, count - 1), r.int(0, count - 1), r.int(1, n === undefined ? 9 : 10000)]),
    }
  },
  worst: (n) => ({ inward: range(-1, n - 1), walks: range(0, n).map((i) => [Math.min(i % 7, n - 1), Math.max(0, n - 1 - (i % 5)), 1 + (i % 9)]) }),
  approaches: [{ code: { js: `
function signatures(inward, walks) {
  const n = inward.length, size = Array(n).fill(1), heavy = Array(n).fill(-1);
  for (let v = n - 1; v > 0; v--) {
    const p = inward[v];
    size[p] += size[v];
    if (heavy[p] < 0 || size[v] >= size[heavy[p]]) heavy[p] = v;
  }
  const head = inward.map((_, v) => v);
  for (let v = 1; v < n; v++) {
    if (heavy[inward[v]] === v) head[v] = head[inward[v]];   //@ chain
  }

  const book = Array(n).fill(0);
  for (let [a, b, count] of walks) {
    book[a] += count;                         //@ ends
    book[b] += count;                         //@ ends
    while (head[a] !== head[b]) {
      if (head[a] > head[b]) a = inward[head[a]];   //@ jump
      else b = inward[head[b]];               //@ jump-b
    }
    const meet = Math.min(a, b);
    book[meet] -= count;                      //@ back
    if (meet > 0) book[inward[meet]] -= count;   //@ further
  }

  for (let v = n - 1; v > 0; v--) book[inward[v]] += book[v];   //@ add
  return book;                                //@ end
}
` } }],
}
