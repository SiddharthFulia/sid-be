// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['arrays'],
  call: {
    name: 'reachesTheEnd',
    takes: { leaps: { type: 'int[]', label: 'Longest leap from each stone', min: 0, max: 100000, least: 1, upTo: 30000, most: 8 } },
    gives: 'bool',
  },
  examples: [
    { in: { leaps: [2, 3, 1, 0, 2, 0, 1] }, out: true, why: 'From stone 0 to 1, from there three stones on to 4, and then to 6. Jumping to stone 2 first would end on the 0 of stone 3.' },
    { in: { leaps: [2, 1, 1, 0, 3, 1] }, out: false, why: 'Every way ends on stone 3, and there it is stuck. Stone 4 has a long leap, but nobody gets there.' },
    { in: { leaps: [0] }, out: true, why: 'The first stone is also the last one, so no jump is needed.' },
  ],
  cases: [
    { name: 'Stuck on the first stone', in: { leaps: [0, 3] } },
    { name: 'One jump is enough', in: { leaps: [3, 0, 0, 0] } },
    { name: 'One stone short', in: { leaps: [2, 0, 0, 5] } },
    { name: 'Only steps of one', in: { leaps: [1, 1, 1, 1, 0] } },
    { name: 'The long leap leads into a trap', in: { leaps: [3, 4, 0, 0, 0, 1] } },
    { name: 'A strong stone behind the gap', in: { leaps: [1, 1, 0, 9, 1] } },
    { name: 'Leaps far past the end', in: { leaps: [100000, 0] } },
    { name: 'Exactly to the last stone', in: { leaps: [1, 2, 0, 1, 0] } },
    { name: 'The last jump may be shorter', in: { leaps: [1, 5, 0, 0] } },
    { name: 'Only a leap past the end helps', in: { leaps: [2, 0, 9, 0] } },
  ],
  large: [1000, 30000],
  random(r, n = null) {
    if (n) return { leaps: range(0, n).map((i) => (r.chance(0.3) ? 0 : r.int(1, Math.min(100000, i < n / 2 ? n : 9)))) }
    const size = r.int(1, 8), most = r.pick([2, 2, 3])
    return { leaps: range(0, size).map(() => (r.chance(0.35) ? 0 : r.int(1, most))) }
  },
  worst: (n) => ({ leaps: range(0, n).map((i) => Math.max(0, n - 2 - i)) }),
  approaches: [{ code: { js: `
function reachesTheEnd(leaps) {
  const last = leaps.length - 1;
  let reach = 0;                                 //@ begin
  for (let i = 0; i <= reach; i++) {
    reach = Math.max(reach, i + leaps[i]);       //@ farther
    if (reach >= last) return true;              //@ there
  }
  return false;                                  //@ stuck
}
` } }],
}
