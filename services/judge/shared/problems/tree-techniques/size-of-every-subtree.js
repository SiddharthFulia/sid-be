// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function pipes(waterFrom) {
  const feeds = waterFrom.map(() => []), spring = waterFrom.indexOf(-1), order = spring < 0 ? [] : [spring]
  waterFrom.forEach((p, i) => feeds[p]?.push(i))
  for (let i = 0; i < order.length; i++) order.push(...feeds[order[i]])
  const behind = (v) => [v, ...feeds[v].flatMap(behind)]
  return { feeds, spring, order, behind, tree: (tone = {}, notes) => ({ cells: range(0, waterFrom.length), kids: feeds, root: spring, tone, ...(notes ? { notes } : {}) }) }
}
export default {
  level: 'easy',
  sections: ['binary-trees'],
  call: {
    name: 'housesCutOff',
    takes: { waterFrom: { type: 'int[]', label: 'Water comes from house', min: -1, max: 49999, least: 1, upTo: 50000, most: 9 } },
    gives: 'int[]',
    valid({ waterFrom }) {
      if (waterFrom.filter((p) => p === -1).length !== 1) return 'Exactly one house has the spring. Write -1 there.'
      if (waterFrom.some((p) => p >= waterFrom.length)) return `The houses have the numbers 0 to ${waterFrom.length - 1}.`
      if (pipes(waterFrom).order.length < waterFrom.length) return 'Some houses pass the water round in a circle. Every house has to get it from the spring.'
      return undefined
    },
  },
  examples: [
    { in: { waterFrom: [6, 3, 4, -1, 6, 1, 3, 1, 4] }, out: [1, 3, 1, 9, 3, 1, 5, 1, 1], why: 'Through house 6 flows the water for 0, 4, 2 and 8. With itself that makes 5. The spring is in house 3, so its valve cuts off all 9.' },
    { in: { waterFrom: [1, 2, -1] }, out: [1, 2, 3], why: 'One pipe after the other, from 2 to 1 to 0. The nearer to the spring, the more houses depend on the valve.' },
    { in: { waterFrom: [-1, 0, 1, 1] }, out: [4, 3, 1, 1], why: 'House 1 passes the water on to 2 and 3. All of it comes from house 0.' },
  ],
  cases: [
    { name: 'A single house', in: { waterFrom: [-1] } },
    { name: 'Two houses', in: { waterFrom: [1, -1] } },
    { name: 'All get it from the spring', in: { waterFrom: [4, 4, 4, 4, -1, 4] } },
    { name: 'One long row upwards', in: { waterFrom: [-1, 0, 1, 2, 3, 4, 5] } },
    { name: 'One long row downwards', in: { waterFrom: [1, 2, 3, 4, 5, 6, -1] } },
    { name: 'Two branches of different length', in: { waterFrom: [-1, 0, 0, 1, 3, 4] } },
    { name: 'Row with a branch at the end', in: { waterFrom: [3, 3, 0, -1, 2, 2, 2] } },
    { name: 'Everybody feeds two', in: { waterFrom: range(0, 31).map((i) => (i ? (i - 1) >> 1 : -1)) } },
  ],
  large: [1000, 50000],
  random(r, n) {
    const count = n === undefined ? r.int(1, 9) : n, near = r.chance(0.5), names = r.shuffle(range(0, count)), waterFrom = Array(count).fill(-1)
    for (let i = 1; i < count; i++) waterFrom[names[i]] = names[r.int(near ? Math.max(0, i - 3) : 0, i - 1)]
    return { waterFrom }
  },
  worst: (n) => ({ waterFrom: range(0, n).map((i) => (i + 1 < n ? i + 1 : -1)) }),
  approaches: [{ code: { js: `
function housesCutOff(waterFrom) {
  const n = waterFrom.length;
  const size = Array(n).fill(1), missing = Array(n).fill(0);   //@ begin
  for (const p of waterFrom) if (p >= 0) missing[p]++;         //@ begin

  const waiting = [];
  for (let v = 0; v < n; v++) if (missing[v] === 0) waiting.push(v);   //@ ready
  for (let i = 0; i < waiting.length; i++) {
    const v = waiting[i], p = waterFrom[v];
    if (p < 0) break;
    size[p] += size[v];                             //@ report
    missing[p]--;                                   //@ less
    if (missing[p] === 0) waiting.push(p);          //@ next
  }
  return size;                                      //@ end
}
` } }],
}
