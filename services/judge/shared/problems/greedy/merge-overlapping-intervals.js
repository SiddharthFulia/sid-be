// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['sorting'],
  call: {
    name: 'mergeIntervals',
    takes: { intervals: { type: 'int[][]', label: 'Intervals', min: 0, max: 1000000, least: 1, upTo: 20000, most: 8 } },
    gives: 'int[][]',
    valid({ intervals }) {
      const odd = intervals.find((x) => x.length !== 2 || x[0] > x[1])
      if (odd) return `[${odd.join(', ')}] is no interval. Write two numbers, the smaller one first.`
    },
  },
  examples: [
    { in: { intervals: [[9, 13], [1, 4], [18, 20], [3, 7], [12, 15]] }, out: [[1, 7], [9, 15], [18, 20]], why: '1 to 4 and 3 to 7 share the stretch from 3 to 4. 9 to 13 and 12 to 15 overlap too. 18 to 20 stands alone.' },
    { in: { intervals: [[2, 5], [5, 8]] }, out: [[2, 8]], why: 'Both contain the point 5. Touching is enough.' },
    { in: { intervals: [[1, 12], [3, 5], [6, 8]] }, out: [[1, 12]], why: 'The two short ones lie inside the long one and add nothing.' },
  ],
  cases: [
    { name: 'One interval', in: { intervals: [[4, 9]] } },
    { name: 'All the same', in: { intervals: [[2, 6], [2, 6], [2, 6]] } },
    { name: 'Touching in a row', in: { intervals: [[6, 9], [0, 3], [3, 6]] } },
    { name: 'Single points', in: { intervals: [[5, 5], [7, 7], [5, 5]] } },
    { name: 'The first covers all', in: { intervals: [[0, 1000000], [3, 5], [999999, 1000000]] } },
    { name: 'None overlap', in: { intervals: [[30, 31], [20, 21], [10, 11]] } },
  ],
  large: [1000, 20000],
  random: (r, n = r.int(1, 8)) => ({ intervals: r.list(n, () => { const a = r.int(0, n > 8 ? 9 * n : 34); return [a, a + r.int(0, 9)] }) }),
  worst: (n) => ({ intervals: Array.from({ length: n }, (_, i) => [((i * 7919) % n) * 3, ((i * 7919) % n) * 3 + 1]) }),
  approaches: [{ code: { js: `
function mergeIntervals(intervals) {
  const sorted = [...intervals].sort((x, y) => x[0] - y[0]);   //@ sort
  const result = [];
  for (const [a, b] of sorted) {
    const last = result[result.length - 1];
    if (!last || a > last[1]) {                                //@ open
      result.push([a, b]);                                     //@ open
    } else {
      last[1] = Math.max(last[1], b);                          //@ stretch
    }
  }
  return result;                                               //@ end
}
` } }],
}
