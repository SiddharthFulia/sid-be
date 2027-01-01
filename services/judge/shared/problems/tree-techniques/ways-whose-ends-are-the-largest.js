// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const nearOf = (n, trails) => { const near = upTo(n).map(() => []); for (const [a, b] of trails) { near[a].push(b); near[b].push(a) } return near }
const reach = (near, start, open = () => true) => { const seen = new Set([start]); for (const a of seen) for (const b of near[a]) if (open(b)) seen.add(b); return [...seen] }
const SAMPLE = [[0, 1], [1, 2], [1, 3], [3, 4], [4, 5], [5, 6], [6, 7]]
export default {
  level: 'very hard',
  call: {
    name: 'visitingPairs',
    takes: {
      heights: { type: 'int[]', label: 'Heights of the spots', min: 1, max: 100000, least: 1, upTo: 100000, most: 8 },
      trails: { type: 'int[][]', label: 'Trails (between, and)', min: 0, max: 99999, least: 0, upTo: 99999, most: 7 },
    },
    gives: 'long',
    valid({ heights, trails }) {
      const n = heights.length
      if (trails.some((x) => x.length !== 2)) return 'Each trail needs two spots, such as [0, 3].'
      if (trails.some(([a, b]) => a === b)) return 'A trail has to join two different spots.'
      const far = trails.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no spot ${far}. With ${n} heights the last spot is ${n - 1}.`
      if (trails.length !== n - 1) return `${n} spots need ${n - 1} trails, so that there is exactly one way between any two of them.`
      if (reach(nearOf(n, trails), 0).length < n) return 'From every spot there has to be a way to every other one.'
    },
  },
  examples: [
    { in: { heights: [3, 1, 3, 2, 3, 4, 2, 4], trails: SAMPLE }, out: 4, why: 'A, C and E sit at height 3 with only lower spots between them: 3 pairs. F and H at height 4 are the fourth. D and G both sit at 2, but the way between them climbs over E and F.' },
    { in: { heights: [5, 5, 5, 5], trails: [[0, 2], [2, 1], [2, 3]] }, out: 6, why: 'All four sit equally high, and passing somebody of the same height is allowed. So each one visits every other one.' },
    { in: { heights: [2, 6, 2], trails: [[0, 1], [2, 1]] }, out: 0, why: 'A and C sit equally high, but B lies between them and is higher.' },
  ],
  cases: [
    { name: 'A single shepherd', in: { heights: [7], trails: [] } },
    { name: 'Two neighbours at the same height', in: { heights: [100000, 100000], trails: [[1, 0]] } },
    { name: 'Always uphill', in: { heights: [1, 2, 3, 4, 5], trails: [[0, 1], [1, 2], [2, 3], [3, 4]] } },
    { name: 'A low one after a high one', in: { heights: [2, 4, 2, 1, 2], trails: [[0, 1], [0, 2], [2, 3], [3, 4]] } },
    { name: 'Five in a row at the same height', in: { heights: [6, 6, 6, 6, 6], trails: [[3, 1], [1, 4], [4, 0], [0, 2]] } },
    { name: 'Low middle, high ends', in: { heights: [1, 9, 9, 9, 9], trails: [[0, 1], [0, 2], [0, 3], [0, 4]] } },
    { name: 'High middle, low ends', in: { heights: [9, 1, 1, 1, 1], trails: [[0, 1], [0, 2], [0, 3], [0, 4]] } },
    { name: 'Up and down', in: { heights: [3, 1, 2, 1, 3, 1, 2, 1, 3], trails: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8]] } },
  ],
  large: [1000, 100000],
  random(r, n) {
    const size = n ?? r.int(3, 8), high = n ? 40 : r.int(2, 4), back = n ? 30 : 3
    return { heights: upTo(size).map(() => r.int(1, high)), trails: r.shuffle(upTo(size - 1).map((i) => (r.chance(0.5) ? [i + 1, r.int(Math.max(0, i + 1 - back), i)] : [r.int(Math.max(0, i + 1 - back), i), i + 1]))) }
  },
  worst: (n) => ({ heights: Array(n).fill(500), trails: upTo(n - 1).map((i) => [i, i + 1]) }),
  approaches: [{ code: { js: `
function visitingPairs(heights, trails) {
  const parent = heights.map((_, i) => i);
  const top = [...heights];
  const many = heights.map(() => 1);           //@ begin

  function lake(x) {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  }

  const higherEnd = ([a, b]) => Math.max(heights[a], heights[b]);
  const sorted = [...trails].sort((x, y) => higherEnd(x) - higherEnd(y));   //@ sort
  let pairs = 0;
  for (const trail of sorted) {
    let a = lake(trail[0]), b = lake(trail[1]);   //@ trail
    if (top[a] < top[b]) [a, b] = [b, a];
    if (top[a] === top[b]) {
      pairs += many[a] * many[b];              //@ multiply
      many[a] += many[b];
    }
    parent[b] = a;                             //@ join
  }
  return pairs;                                //@ end
}
` } }],
}
