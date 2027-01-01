// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'findStart',
    takes: {
      charge: { type: 'int[]', label: 'Charge at each pier', min: 0, max: 10000, least: 1, upTo: 100000, most: 7 },
      way: { type: 'int[]', label: 'Way to the next pier', min: 0, max: 10000, least: 1, upTo: 100000, most: 7 },
    },
    gives: 'int',
    valid: ({ charge, way }) => (charge.length === way.length ? undefined : `There are ${charge.length} piers but ${way.length} ways. Each pier needs one.`),
  },
  examples: [
    { in: { charge: [5, 4, 1, 3, 7, 2], way: [3, 3, 6, 2, 3, 5] }, out: 3, why: 'From pier 3 the battery holds 1, 5, 2, 4, 5 and 0 on arrival. From every other pier it runs out somewhere.' },
    { in: { charge: [4, 1, 2], way: [3, 3, 2] }, out: -1, why: 'All piers together give 7, but the round needs 8. No start can make up for that.' },
    { in: { charge: [1, 4, 3], way: [3, 2, 1] }, out: 1, why: 'Pier 1 and pier 2 both work. The smaller number is asked for.' },
  ],
  cases: [
    { name: 'One pier with enough', in: { charge: [3], way: [3] } },
    { name: 'One pier with too little', in: { charge: [2], way: [5] } },
    { name: 'Nothing gained, nothing lost', in: { charge: [2, 2, 2], way: [2, 2, 2] } },
    { name: 'Only the last pier works', in: { charge: [1, 1, 1, 9], way: [3, 3, 3, 1] } },
    { name: 'The first pier works', in: { charge: [6, 1, 1, 2], way: [1, 3, 3, 3] } },
    { name: 'A small gain before a large one', in: { charge: [0, 3, 8, 0], way: [4, 2, 1, 4] } },
    { name: 'One missing in all', in: { charge: [2, 1, 4, 1], way: [3, 1, 1, 4] } },
    { name: 'Up to the last pier, but not around', in: { charge: [0, 5, 2], way: [6, 3, 2] } },
    { name: 'Two failures on the way', in: { charge: [2, 1, 3, 0, 9, 1], way: [1, 4, 2, 3, 3, 2] } },
    { name: 'Largest values', in: { charge: [0, 10000, 10000], way: [10000, 0, 10000] } },
  ],
  large: [1000, 100000],
  random(r, n = null) {
    const size = n ?? r.int(1, 7), top = n ? 10000 : 8, charge = r.ints(size, 0, top)
    // The same values in another order: so a round is possible, more often than not.
    if (n || r.chance(0.7)) return { charge, way: n ? charge.map((_, i) => charge[(i + 3) % size]) : r.shuffle(charge) }
    return { charge, way: r.ints(size, 0, top) }
  },
  worst: (n) => ({ charge: range(0, n).map(() => 1), way: range(0, n).map((i) => (i === n - 1 ? 2 : 1)) }),
  approaches: [{ code: { js: `
function findStart(charge, way) {
  let start = 0, battery = 0, total = 0;    //@ begin
  for (let i = 0; i < charge.length; i++) {
    const gain = charge[i] - way[i];        //@ load
    battery += gain;                        //@ load
    total += gain;                          //@ load
    if (battery < 0) {                      //@ skip
      start = i + 1;                        //@ skip
      battery = 0;                          //@ skip
    }
  }
  return total >= 0 ? start : -1;           //@ end
}
` } }],
}
