// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['arrays'],
  call: {
    name: 'turnAround',
    takes: { wagons: { type: 'int[]', label: 'Wagons', min: 0, max: 1000000, least: 0, upTo: 100000, most: 10 } },
    gives: 'int[]',
  },
  examples: [
    { in: { wagons: [5, 9, 2, 7, 1, 4] }, out: [4, 1, 7, 2, 9, 5], why: 'The 4 came last and is first now, the 5 went from the front to the back. Nothing is sorted here.' },
    { in: { wagons: [3, 8, 6] }, out: [6, 8, 3], why: 'With an odd number of wagons the one in the middle keeps its place.' },
    { in: { wagons: [2, 2, 7, 7] }, out: [7, 7, 2, 2], why: 'Equal numbers are no exception. Each place gets what stood at the same distance from the other end.' },
    { in: { wagons: [11] }, out: [11], why: 'One wagon alone looks the same from both sides.' },
  ],
  cases: [
    { name: 'No wagon', in: { wagons: [] } },
    { name: 'Two wagons', in: { wagons: [1, 2] } },
    { name: 'Reads the same from both ends', in: { wagons: [4, 7, 7, 4] } },
    { name: 'In rising order', in: { wagons: [1, 2, 3, 4, 5] } },
    { name: 'In falling order', in: { wagons: [9, 6, 3, 1] } },
    { name: 'Only the middle pair differs', in: { wagons: [3, 1, 2, 3] } },
    { name: 'Smallest and largest number', in: { wagons: [0, 1000000, 0] } },
    { name: 'Zero at the front', in: { wagons: [0, 0, 5] } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(0, 10)) => ({ wagons: r.ints(n, 0, n > 10 ? 1000000 : 30) }),
  worst: (n) => ({ wagons: range(0, n) }),
  approaches: [{ code: { js: `
function turnAround(wagons) {
  let lo = 0, hi = wagons.length - 1;        //@ begin
  while (lo < hi) {
    const held = wagons[lo];                 //@ swap
    wagons[lo] = wagons[hi];                 //@ swap
    wagons[hi] = held;                       //@ swap
    lo++;                                    //@ move
    hi--;                                    //@ move
  }
  return wagons;                             //@ end
}
` } }],
}
