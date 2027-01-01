// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['hashing'],
  call: {
    name: 'countStretches',
    takes: {
      nums: { type: 'int[]', label: 'Numbers', min: -1000, max: 1000, least: 0, upTo: 100000, most: 8 },
      target: { type: 'int', label: 'Target', min: -1000000, max: 1000000 },
    },
    gives: 'long',
  },
  examples: [
    { in: { nums: [2, -1, 3, 1, -4, 4], target: 4 }, out: 4, why: '2 − 1 + 3, then 3 + 1, then 3 + 1 − 4 + 4, and the 4 alone. The third one contains the second and counts all the same.' },
    { in: { nums: [0, 0, 0], target: 0 }, out: 6, why: 'Three single zeros, two pairs and all three together.' },
    { in: { nums: [1, 2, 3], target: 7 }, out: 0, why: 'The largest sum is 6. No stretch gets to 7.' },
  ],
  cases: [
    { name: 'Empty list', in: { nums: [], target: 0 } },
    { name: 'One number that fits', in: { nums: [5], target: 5 } },
    { name: 'One number that does not', in: { nums: [5], target: 0 } },
    { name: 'Sum 0 without a zero', in: { nums: [3, -3, 3, -3], target: 0 } },
    { name: 'The whole list', in: { nums: [1, 2, 3, 4], target: 10 } },
    { name: 'Target below zero', in: { nums: [-2, -1, 1, -3], target: -3 } },
    { name: 'The same stretch many times', in: { nums: [1, 1, 1, 1, 1], target: 2 } },
    { name: 'Largest numbers', in: { nums: [1000, -1000, 1000], target: 1000 } },
    { name: 'The smallest sum there can be', in: { nums: Array(1000).fill(-1000), target: -1000000 } },
    { name: 'The largest sum there can be', in: { nums: [0, ...Array(1000).fill(1000)], target: 1000000 } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(0, 8)) => ({ nums: r.ints(n, n > 8 ? -20 : -3, n > 8 ? 20 : 4), target: r.chance(0.35) ? 0 : r.int(-3, 6) }),
  worst: (n) => ({ nums: Array(n).fill(0), target: 0 }),
  approaches: [{ code: { js: `
function countStretches(nums, target) {
  const seen = new Map([[0, 1]]);               //@ begin
  let total = 0, count = 0;                     //@ begin
  for (const number of nums) {
    total += number;                            //@ look
    count += seen.get(total - target) ?? 0;     //@ look
    seen.set(total, (seen.get(total) ?? 0) + 1);   //@ store
  }
  return count;                                 //@ end
}
` } }],
}
