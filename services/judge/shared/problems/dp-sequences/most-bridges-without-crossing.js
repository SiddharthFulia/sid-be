// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'mostBridges',
    takes: { plans: { type: 'int[][]', label: 'Plans: north town, south town', min: 1, max: 1000, least: 1, upTo: 100000, most: 7 } },
    gives: 'int',
    valid({ plans }) {
      if (plans.some((p) => p.length !== 2)) return 'Every plan needs two towns, the one in the north and the one in the south.'
      if (new Set(plans.map(([n, s]) => n * 1001 + s)).size < plans.length) return 'Every plan may be there only once.'
      return undefined
    },
  },
  examples: [
    { in: { plans: [[1, 4], [5, 5], [2, 1], [4, 2], [3, 5], [2, 2], [5, 3]] }, out: 5, why: 'Without N1-S4 and N3-S5 nothing crosses any more. The other five touch in the towns N2, N5 and S2, which is fine.' },
    { in: { plans: [[1, 3], [2, 2], [3, 1]] }, out: 1, why: 'Each of the three crosses both others.' },
    { in: { plans: [[2, 1], [2, 4], [2, 3]] }, out: 3, why: 'All of them begin in the same town and spread out like a fan.' },
  ],
  cases: [
    { name: 'One plan', in: { plans: [[7, 7]] } },
    { name: 'All four cross each other', in: { plans: [[1, 4], [2, 3], [3, 2], [4, 1]] } },
    { name: 'All to the same town', in: { plans: [[1, 3], [5, 3], [2, 3], [4, 3]] } },
    { name: 'Side by side, listed backwards', in: { plans: [[4, 4], [3, 3], [2, 2], [1, 1]] } },
    { name: 'One long bridge blocks three', in: { plans: [[1, 9], [2, 3], [4, 5], [6, 7]] } },
    { name: 'To and fro between the banks', in: { plans: [[1, 1], [2, 1], [2, 2], [3, 2], [3, 3]] } },
    { name: 'Two groups that cross', in: { plans: [[1, 5], [2, 6], [3, 7], [5, 1], [6, 2], [7, 3], [8, 4]] } },
    { name: 'First and last towns', in: { plans: [[1000, 1], [1, 1000], [1000, 1000], [1, 1]] } },
    { name: 'The first plan is in the way', in: { plans: [[2, 5], [3, 3], [1, 1], [3, 2], [4, 3]] } },
  ],
  large: [1000, 100000],
  random(r, n = null) {
    const last = n ? 1000 : r.pick([3, 4, 5]), size = n ?? r.int(1, 7), seen = new Set(), plans = []
    while (plans.length < size) {
      const p = [r.int(1, last), r.int(1, last)]
      if (!seen.has(p.join())) { seen.add(p.join()); plans.push(p) }
    }
    return { plans }
  },
  worst: (n) => ({ plans: range(0, n).map((i) => (i * 7919 + 13) % 1000000).map((v) => [1 + Math.floor(v / 1000), 1 + (v % 1000)]) }),
  approaches: [{ code: { js: `
function mostBridges(plans) {
  const sorted = [...plans].sort((p, q) => p[0] - q[0] || p[1] - q[1]);   //@ sort
  const ends = [];
  for (const [, s] of sorted) {
    let low = 0, high = ends.length;
    while (low < high) {                             //@ find
      const middle = (low + high) >> 1;
      if (ends[middle] <= s) low = middle + 1;
      else high = middle;
    }
    if (low === ends.length) ends.push(s);           //@ add
    else ends[low] = s;                              //@ better
  }
  return ends.length;                                //@ end
}
` } }],
}
