// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
export default {
  level: 'medium',
  call: {
    name: 'zeroTriples',
    takes: { nums: { type: 'int[]', label: 'Numbers', min: -100000, max: 100000, least: 3, upTo: 3000, most: 9 } },
    gives: 'int[][]',
  },
  examples: [
    { in: { nums: [2, -4, 1, 2, -3, 3, -4] }, out: [[-4, 1, 3], [-4, 2, 2], [-3, 1, 2]], why: 'Three different triples make 0. The second -4 and the second 2 would only bring some of them again.' },
    { in: { nums: [4, -2, 7, -8, 1] }, out: [[-8, 1, 7]], why: '4 + (-2) + (-2) would be 0 as well, but there is only one -2 in the list. The same goes for 4 + 4 + (-8).' },
    { in: { nums: [0, 0, 0, 0] }, out: [[0, 0, 0]], why: 'Three of the four zeros can be chosen in four ways, and all of them are the same triple.' },
  ],
  cases: [
    { name: 'Three numbers that fit', in: { nums: [5, -8, 3] } },
    { name: 'Three numbers that do not fit', in: { nums: [5, -8, 4] } },
    { name: 'All above zero', in: { nums: [3, 1, 2, 9] } },
    { name: 'Two zeros are not enough', in: { nums: [0, 6, 0, -5] } },
    { name: 'Every value several times', in: { nums: [-1, 2, -1, 0, 1, 2, 1, -1, 0] } },
    { name: 'Largest values', in: { nums: [100000, -100000, 50000, 0, 50000, -50000] } },
    { name: 'One number, many partners', in: { nums: [-7, 1, 2, 3, 4, 5, 6] } },
  ],
  large: [300, 3000],
  same: 'any order inside too',
  random: (r, n = r.int(3, 9)) => ({ nums: n > 9 ? r.ints(n, -100000, 100000) : r.ints(n, -r.int(2, 8), r.int(2, 8)) }),
  worst: (n) => ({ nums: Array.from({ length: n }, (_, i) => 2 * i - n + 1 - (n % 2)) }),
  approaches: [{ code: { js: `
function zeroTriples(nums) {
  const sorted = [...nums].sort((a, b) => a - b);             //@ sort
  const found = [];
  for (let i = 0; i < sorted.length - 2; i++) {
    if (sorted[i] > 0) break;                                 //@ stop
    if (i > 0 && sorted[i] === sorted[i - 1]) continue;       //@ again
    let lo = i + 1, hi = sorted.length - 1;                   //@ hold
    while (lo < hi) {
      const sum = sorted[i] + sorted[lo] + sorted[hi];
      if (sum < 0) lo++;                                      //@ small
      else if (sum > 0) hi--;                                 //@ large
      else {
        found.push([sorted[i], sorted[lo], sorted[hi]]);      //@ found
        lo++;                                                 //@ found
        hi--;                                                 //@ found
        while (lo < hi && sorted[lo] === sorted[lo - 1]) lo++; //@ double
      }
    }
  }
  return found;                                               //@ end
}
` } }],
}
