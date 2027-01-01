// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'countGroups',
    takes: {
      market: { type: 'int', label: 'Place of the market', min: 1, max: 1000000 },
      places: { type: 'int[]', label: 'Place of each cart', least: 0, upTo: 50000, most: 7, min: 0, max: 999999 },
      speeds: { type: 'int[]', label: 'Speed of each cart', least: 0, upTo: 50000, most: 7, min: 1, max: 1000000 },
    },
    gives: 'int',
    valid({ market, places, speeds }) {
      if (places.length !== speeds.length) return 'Each cart needs a place and a speed, so both lists must have the same length.'
      if (places.some((p) => p >= market)) return 'Every cart must still be before the market.'
      if (new Set(places).size !== places.length) return 'Two carts cannot be at the same place.'
    },
  },
  examples: [
    { in: { market: 20, places: [5, 16, 10, 2, 14, 0], speeds: [3, 1, 4, 4, 3, 2] }, out: 3, why: 'The carts at 14 and 10 get stuck behind the one at 16. The one at 2 gets stuck behind the one at 5. The one at 0 comes alone.' },
    { in: { market: 9, places: [4, 1], speeds: [2, 2] }, out: 2, why: 'At equal speed the distance between them stays the same.' },
    { in: { market: 12, places: [6, 3], speeds: [2, 3] }, out: 1, why: 'Both need exactly 3 hours. They meet at the gate, and that counts as one group.' },
    { in: { market: 10, places: [6, 4], speeds: [3, 4] }, out: 2, why: 'The front one needs 4/3 hours, the other one 6/4. That is a little longer, so it does not catch up in time.' },
  ],
  cases: [
    { name: 'No carts', in: { market: 5, places: [], speeds: [] } },
    { name: 'One cart', in: { market: 5, places: [2], speeds: [1] } },
    { name: 'All stuck behind the first', in: { market: 10, places: [1, 3, 5, 8], speeds: [9, 8, 7, 1] } },
    { name: 'Nobody catches anybody', in: { market: 10, places: [8, 6, 3, 0], speeds: [4, 3, 2, 1] } },
    { name: 'Stuck behind one who is stuck', in: { market: 12, places: [10, 8, 2], speeds: [1, 4, 8] } },
    { name: 'The slow one starts last', in: { market: 30, places: [0, 10, 20], speeds: [1, 5, 2] } },
    { name: 'One group swallows two others', in: { market: 24, places: [20, 14, 16, 6, 0], speeds: [1, 5, 8, 9, 8] } },
    { name: 'Meet at the gate, three of them', in: { market: 12, places: [0, 8, 6], speeds: [6, 2, 3] } },
    { name: 'Almost at the same time', in: { market: 1000000, places: [1, 2], speeds: [1000000, 999999] } },
    { name: 'The shortest road', in: { market: 1, places: [0], speeds: [1] } },
    { name: 'Both arrive at the same moment', in: { market: 1000000, places: [999999, 0], speeds: [1, 1000000] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(0, 7)) {
    if (n < 10 && r.chance(0.4)) { // whole hours, so that some arrive at the same time
      const speeds = r.shuffle(range(1, 9)).slice(0, n), places = speeds.map((v) => 24 - v * r.int(1, 3)), keep = range(0, n).filter((i) => places.indexOf(places[i]) === i)
      return { market: 24, places: keep.map((i) => places[i]), speeds: keep.map((i) => speeds[i]) }
    }
    const small = n < 10, market = small ? r.int(n + 1, 24) : 1000000
    if (small) return { market, places: r.shuffle(range(0, market)).slice(0, n), speeds: r.ints(n, 1, r.pick([3, 6, 12])) }
    // Nearly equal speeds, so that many groups are left
    const step = Math.floor(market / n), slow = r.int(100, 500)
    return { market, places: r.shuffle(range(0, n)).map((i) => i * step + r.int(0, step - 1)), speeds: r.ints(n, slow, slow + r.int(1, 9)) }
  },
  worst: (n) => ({ market: 1000000, places: range(0, n), speeds: Array(n).fill(1) }),
  approaches: [{ code: { js: `
function countGroups(market, places, speeds) {
  const order = places.map((_, i) => i);
  order.sort((a, b) => places[b] - places[a]);     //@ sort
  let groups = 0, way = 0, pace = 1;
  for (const i of order) {
    const left = market - places[i];
    if (left * pace <= way * speeds[i]) continue;  //@ join
    groups++;                                      //@ lead
    way = left;                                    //@ lead
    pace = speeds[i];                              //@ lead
  }
  return groups;                                   //@ end
}
` } }],
}
