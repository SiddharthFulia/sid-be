// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'closestFit',
    takes: {
      jars: { type: 'int[]', label: 'Widths of the jars', min: 1, max: 1000000, least: 1, upTo: 100000, most: 6 },
      lids: { type: 'int[]', label: 'Widths of the lids', min: 1, max: 1000000, least: 1, upTo: 100000, most: 6 },
    },
    gives: 'int',
  },
  examples: [
    { in: { jars: [62, 20, 83, 45], lids: [54, 28, 97, 34, 66] }, out: 4, why: 'The jar with 62 and the lid with 66 are 4 apart. No other pair is closer, the next best ones are 8 apart: 20 and 28, 62 and 54.' },
    { in: { jars: [40, 75], lids: [58, 36, 90] }, out: 4, why: 'The jar with 40 and the lid with 36. Here the jar is the wider one, and that is just as good.' },
    { in: { jars: [31, 12, 7], lids: [50, 5, 12] }, out: 0, why: 'The width 12 is in both crates.' },
  ],
  cases: [
    { name: 'One of each', in: { jars: [7], lids: [3] } },
    { name: 'The only jar is wider than all lids', in: { jars: [90], lids: [40, 71, 55] } },
    { name: 'All jars are narrower than all lids', in: { jars: [3, 9, 6], lids: [30, 21, 45] } },
    { name: 'The best pair comes last', in: { jars: [10, 30, 50, 71], lids: [20, 40, 60, 72] } },
    { name: 'The same width at different places', in: { jars: [5, 8, 80], lids: [90, 6, 80] } },
    { name: 'The best lid is a little narrower', in: { jars: [90, 52], lids: [70, 51, 120] } },
    { name: 'Equal widths within each crate', in: { jars: [6, 6, 6], lids: [9, 9] } },
    { name: 'One, two and three digits', in: { jars: [9, 100], lids: [10, 80] } },
    { name: 'Narrowest and widest', in: { jars: [1], lids: [1000000] } },
    { name: 'As far apart as they can be', in: { jars: [1000000], lids: [1] } },
  ],
  large: [1000, 100000],
  random(r, n) {
    if (n === undefined) return { jars: r.ints(r.int(1, 6), 1, r.pick([20, 90])), lids: r.ints(r.int(1, 6), 1, r.pick([20, 90])) }
    // Jars at the tens, lids near the fives, and one lid that is closer than all others
    const jars = r.list(n, () => 10 * r.int(1, 99999)), lids = r.list(n, () => 10 * r.int(1, 99999) + r.int(4, 6))
    lids[r.int(0, n - 1)] = r.pick(jars) + r.pick([-3, -2, 2, 3])
    return { jars, lids }
  },
  worst: (n) => ({ jars: range(0, n).map((i) => 9 * i + 1).reverse(), lids: range(0, n).map((i) => 9 * i + (i === n - 1 ? 3 : 5)) }),
  approaches: [{ code: { js: `
function closestFit(jars, lids) {
  const a = [...jars].sort((x, y) => x - y);             //@ sort
  const b = [...lids].sort((x, y) => x - y);             //@ sort
  let i = 0, j = 0, best = Infinity;
  while (i < a.length && j < b.length && best > 0) {
    const gap = Math.abs(a[i] - b[j]);                   //@ look
    if (gap < best) best = gap;                          //@ better
    if (a[i] < b[j]) i++;                                //@ jar
    else j++;                                            //@ lid
  }
  return best;                                           //@ end
}
` } }],
}
