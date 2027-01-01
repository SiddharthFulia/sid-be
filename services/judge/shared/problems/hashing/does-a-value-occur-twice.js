// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['arrays'],
  call: {
    name: 'hasRepeat',
    takes: { nums: { type: 'int[]', label: 'Numbers', min: -1000000000, max: 1000000000, least: 1, upTo: 100000, most: 10 } },
    gives: 'bool',
  },
  examples: [
    { in: { nums: [5, 9, 2, 7, 4, 9, 3] }, out: true, why: 'The 9 stands at place 1 and again at place 5.' },
    { in: { nums: [6, 1, 8, 3] }, out: false, why: 'Four numbers, and all four are different.' },
    { in: { nums: [4, -4, 40] }, out: false, why: '4 and -4 are two different values, and so are 4 and 40.' },
  ],
  cases: [
    { name: 'One number', in: { nums: [7] } },
    { name: 'Two equal numbers', in: { nums: [3, 3] } },
    { name: 'Two different numbers', in: { nums: [3, 8] } },
    { name: 'First and last are equal', in: { nums: [6, 2, 9, 4, 6] } },
    { name: 'The same with a minus sign', in: { nums: [-2, 5, 2, -5] } },
    { name: 'All the same', in: { nums: [0, 0, 0, 0] } },
    { name: 'Smallest and largest', in: { nums: [1000000000, 0, -1000000000, 999999999, 1000000000] } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 10)) => ({ nums: r.ints(n, -Math.max(15, 3 * n), Math.max(15, 3 * n)) }),
  worst: (n) => ({ nums: range(0, n).map((i) => (i * 7919) % 1000003) }),
  approaches: [{ code: { js: `
function hasRepeat(nums) {
  const seen = new Set();          //@ begin
  for (const x of nums) {
    if (seen.has(x)) {             //@ look
      return true;                 //@ found
    }
    seen.add(x);                   //@ add
  }
  return false;                    //@ none
}
` } }],
}
