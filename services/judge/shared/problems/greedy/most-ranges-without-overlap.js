// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'mostRanges',
    takes: { ranges: { type: 'int[][]', label: 'Requests', min: 0, max: 1000000, least: 0, upTo: 20000, most: 8 } },
    gives: 'int',
    valid({ ranges }) {
      const odd = ranges.find((x) => x.length !== 2 || x[0] >= x[1])
      if (odd) return `[${odd.join(', ')}] is no request. Write two numbers, the beginning before the end.`
    },
  },
  examples: [
    { in: { ranges: [[0, 11], [4, 6], [1, 5], [7, 13], [5, 9], [12, 15], [9, 14]] }, out: 3, why: '1 to 5, 5 to 9 and 9 to 14 follow each other without a gap. Four do not fit in any way.' },
    { in: { ranges: [[1, 6], [5, 8], [7, 12]] }, out: 2, why: 'The short one in the middle gets in the way of both others. Without it two fit.' },
    { in: { ranges: [[3, 9], [2, 8], [4, 10]] }, out: 1, why: 'Every two of them overlap, so only one can be accepted.' },
  ],
  cases: [
    { name: 'No request', in: { ranges: [] } },
    { name: 'One request', in: { ranges: [[2, 7]] } },
    { name: 'A long one that begins first', in: { ranges: [[0, 20], [1, 3], [4, 6], [7, 9]] } },
    { name: 'A short one between two others', in: { ranges: [[0, 10], [9, 11], [10, 20]] } },
    { name: 'All one after another', in: { ranges: [[6, 8], [2, 4], [4, 6], [0, 2]] } },
    { name: 'The same request three times', in: { ranges: [[3, 5], [3, 5], [3, 5]] } },
    { name: 'Inside each other', in: { ranges: [[0, 9], [1, 8], [2, 7], [3, 6]] } },
    { name: 'Skipped ones must not block', in: { ranges: [[0, 4], [3, 8], [5, 9], [7, 12]] } },
    { name: 'One, two and three digits', in: { ranges: [[9, 10], [100, 101], [10, 100]] } },
    { name: 'First and last possible time', in: { ranges: [[0, 1000000], [0, 1], [999999, 1000000]] } },
  ],
  large: [20000],
  random: (r, n = r.int(0, 8)) => ({ ranges: r.list(n, () => { const a = r.int(0, n > 8 ? 900000 : 20); return [a, a + r.int(1, n > 8 ? 400 : r.pick([4, 12]))] }) }),
  worst: (n) => ({ ranges: range(0, n).map((i) => (i * 7919) % n).map((k) => [3 * k, 3 * k + 4]) }),
  approaches: [{ code: { js: `
function mostRanges(ranges) {
  const sorted = [...ranges].sort((x, y) => x[1] - y[1]);   //@ sort
  let count = 0, free = 0;
  for (const [from, to] of sorted) {
    if (from < free) continue;                              //@ skip
    count++;                                                //@ take
    free = to;                                              //@ take
  }
  return count;                                             //@ end
}
` } }],
}
