// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'mapsToKeep',
    takes: { maps: { type: 'int[][]', label: 'Maps', min: 0, max: 1000000, least: 0, upTo: 20000, most: 8 } },
    gives: 'int',
    valid({ maps }) {
      const odd = maps.find((x) => x.length !== 2 || x[0] >= x[1])
      if (odd) return `[${odd.join(', ')}] is no map. Write two numbers, the smaller one first.`
      if (new Set(maps.map(String)).size < maps.length) return 'Two maps are the same. Each may be there only once.'
    },
  },
  examples: [
    { in: { maps: [[4, 10], [2, 4], [6, 11], [1, 8], [3, 8], [6, 12]] }, out: 3, why: '2 to 4 and 3 to 8 lie inside 1 to 8, and 6 to 11 lies inside 6 to 12. Left are 1 to 8, 4 to 10 and 6 to 12.' },
    { in: { maps: [[1, 5], [4, 9], [2, 7]] }, out: 3, why: 'The other two together show all of 2 to 7, but neither of them does so alone. All three stay.' },
    { in: { maps: [[0, 3], [0, 8], [5, 8]] }, out: 1, why: 'Both short maps lie inside 0 to 8. One begins at the same place, the other ends at the same place.' },
  ],
  cases: [
    { name: 'No maps', in: { maps: [] } },
    { name: 'One map', in: { maps: [[3, 7]] } },
    { name: 'One inside the other inside the next', in: { maps: [[4, 5], [3, 6], [2, 7], [1, 8]] } },
    { name: 'Like stairs, none inside another', in: { maps: [[1, 4], [2, 5], [3, 6], [4, 7]] } },
    { name: 'All begin at the same place', in: { maps: [[2, 3], [2, 9], [2, 6]] } },
    { name: 'All end at the same place', in: { maps: [[5, 9], [1, 9], [7, 9]] } },
    { name: 'Two far apart', in: { maps: [[8, 12], [0, 3]] } },
    { name: 'A long one and two short ones in a row', in: { maps: [[0, 10], [1, 3], [5, 7]] } },
    { name: 'The largest kilometres', in: { maps: [[0, 1000000], [999999, 1000000], [0, 1]] } },
  ],
  large: [1000, 20000],
  random(r, n = null) {
    const size = n ?? r.int(1, 8), river = n ? 40 * n : 12, seen = new Set(), maps = []
    while (maps.length < size) {
      const from = r.int(0, river), map = [from, from + r.int(1, n ? 4000 : 8)]
      if (!seen.has(String(map))) { seen.add(String(map)); maps.push(map) }
    }
    return { maps }
  },
  worst: (n) => ({ maps: Array.from({ length: n }, (_, i) => { const k = (i * 7919) % n; return [k, n + k] }) }),
  approaches: [{ code: { js: `
function mapsToKeep(maps) {
  const sorted = [...maps].sort((a, b) => a[0] - b[0] || b[1] - a[1]);   //@ sort
  let left = 0, reach = -1;
  for (const [, to] of sorted) {                             //@ inside
    if (to > reach) {                                        //@ inside stays
      reach = to;                                            //@ stays
      left++;                                                //@ stays
    }
  }
  return left;                                               //@ end
}
` } }],
}
