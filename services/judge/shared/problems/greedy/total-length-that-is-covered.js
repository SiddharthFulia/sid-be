// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['geometry', 'offline-methods'],
  call: {
    name: 'chalkedLength',
    takes: { strokes: { type: 'int[][]', label: 'Strokes', min: 0, max: 1000000000, least: 0, upTo: 20000, most: 7 } },
    gives: 'int',
    valid({ strokes }) {
      const odd = strokes.find((x) => x.length !== 2 || x[0] >= x[1])
      if (odd) return `[${odd.join(', ')}] is no stroke. Write two numbers, the smaller one first.`
    },
  },
  examples: [
    { in: { strokes: [[6, 12], [2, 10], [3, 5], [1, 4], [15, 18]] }, out: 14, why: 'From 1 to 12 there is chalk everywhere, which makes 11 metres. From 15 to 18 there are 3 more.' },
    { in: { strokes: [[0, 4], [4, 6]] }, out: 6, why: 'The second stroke begins where the first one ends. Nothing lies on top of each other, so 4 and 2 are added.' },
    { in: { strokes: [[1, 9], [2, 4], [5, 8]] }, out: 8, why: 'The two short strokes lie on the long one and add nothing.' },
  ],
  cases: [
    { name: 'No strokes', in: { strokes: [] } },
    { name: 'One stroke', in: { strokes: [[7, 10]] } },
    { name: 'All on the same place', in: { strokes: [[2, 6], [2, 6], [2, 6]] } },
    { name: 'All far apart', in: { strokes: [[20, 21], [0, 2], [9, 13]] } },
    { name: 'Three on top of each other', in: { strokes: [[0, 5], [2, 7], [3, 9]] } },
    { name: 'A short one between two that overlap', in: { strokes: [[0, 10], [1, 3], [4, 12]] } },
    { name: 'One behind the other', in: { strokes: [[6, 9], [0, 3], [3, 6]] } },
    { name: 'The whole length', in: { strokes: [[0, 1000000000], [5, 999999999], [1, 2]] } },
    { name: 'Two tips of a long pavement', in: { strokes: [[999999998, 1000000000], [0, 1]] } },
  ],
  large: [1000, 20000],
  random: (r, n = null) => ({ strokes: r.list(n ?? r.int(1, 6), () => { const a = r.int(0, n ? 20 * n : 14); return [a, a + r.int(1, n ? 30 : 6)] }) }),
  worst: (n) => ({ strokes: Array.from({ length: n }, (_, i) => { const k = (i * 7919) % n; return [3 * k, 3 * k + 2] }) }),
  approaches: [{ code: { js: `
function chalkedLength(strokes) {
  const sorted = [...strokes].sort((a, b) => a[0] - b[0]);   //@ sort
  let total = 0, end = -1;
  for (const [from, to] of sorted) {
    if (to > end) {                                          //@ skip add
      total += to - Math.max(from, end);                     //@ add
      end = to;                                              //@ add
    }
  }
  return total;                                              //@ end
}
` } }],
}
