// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['arrays'],
  call: {
    name: 'longestRun',
    takes: { nums: { type: 'int[]', label: 'Numbers', min: -1000000000, max: 1000000000, least: 0, upTo: 100000, most: 10 } },
    gives: 'int',
  },
  examples: [
    { in: { nums: [14, 3, 15, 4, 4, 16, 5, 6] }, out: 4, why: 'The row 3, 4, 5, 6 has four cards. 14, 15, 16 has only three, and the second 4 is of no use.' },
    { in: { nums: [9, 2, 11, 8, 10] }, out: 4, why: 'The row is 8, 9, 10, 11. The 2 is too far away to join.' },
    { in: { nums: [1, 30, -1, 0] }, out: 3, why: 'Below 0 it goes on in the same way: -1, 0, 1.' },
    { in: { nums: [7, 7, 7] }, out: 1, why: 'Three equal cards still make a row of only one.' },
  ],
  cases: [
    { name: 'No numbers', in: { nums: [] } },
    { name: 'One number', in: { nums: [12] } },
    { name: 'No two belong together', in: { nums: [40, 10, 30, 20] } },
    { name: 'A double number in the longest row', in: { nums: [5, 6, 5, 7, 6] } },
    { name: 'Longest row at the top', in: { nums: [1, 2, 50, 52, 51] } },
    { name: 'From 98 to 101', in: { nums: [101, 98, 100, 99, 1] } },
    { name: 'All below 0', in: { nums: [-3, -5, -4, -9] } },
    { name: 'Smallest and largest', in: { nums: [1000000000, -1000000000, 999999999, -999999998, -999999999] } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(0, 10)) {
    const from = r.pick([0, 5, -6, 95])
    return { nums: r.ints(n, from, from + n + 4) }
  },
  worst: (n) => ({ nums: range(0, n).map((i) => (i * 7919) % n) }),
  approaches: [{ code: { js: `
function longestRun(nums) {
  const numbers = new Set(nums);           //@ set
  let best = 0;                            //@ set
  for (const x of numbers) {
    if (numbers.has(x - 1)) continue;      //@ skip
    let length = 1;                        //@ first
    while (numbers.has(x + length)) {      //@ count
      length++;                            //@ count
    }
    best = Math.max(best, length);         //@ best
  }
  return best;                             //@ end
}
` } }],
}
