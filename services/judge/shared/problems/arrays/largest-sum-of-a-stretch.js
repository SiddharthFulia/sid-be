// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['dp-sequences'],
  call: {
    name: 'bestStretch',
    takes: { nums: { type: 'int[]', label: 'Points per round', min: -10000, max: 10000, least: 1, upTo: 100000, most: 10 } },
    gives: 'int',
  },
  examples: [
    { in: { nums: [3, -5, 4, -1, 6, -9, 5] }, out: 9, why: '4 − 1 + 6 = 9. The loss of 1 in the middle is worth taking, the loss of 9 after it is not.' },
    { in: { nums: [-8, -3, -5] }, out: -3, why: 'Something has to be chosen, and the smallest loss is 3. An empty stretch with total 0 is not allowed.' },
    { in: { nums: [2, 7, 1] }, out: 10, why: 'Without negative numbers the whole list is the best stretch.' },
  ],
  cases: [
    { name: 'One number', in: { nums: [6] } },
    { name: 'One loss', in: { nums: [-4] } },
    { name: 'All lost', in: { nums: [-7, -2, -9, -2] } },
    { name: 'Best at the very end', in: { nums: [5, -8, 3, -1, 7] } },
    { name: 'Best at the very start', in: { nums: [6, 2, -9, 4] } },
    { name: 'A loss that is just worth it', in: { nums: [5, -4, 5, -6, 5] } },
    { name: 'Zeros between losses', in: { nums: [-3, 0, -2] } },
    { name: 'Largest numbers', in: { nums: [10000, 10000, -10000, 10000] } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 9)) => ({ nums: r.ints(n, n > 9 ? -10000 : -9, n > 9 ? 10000 : 8) }),
  worst: (n) => ({ nums: Array.from({ length: n }, (_, i) => (i % 3 === 1 ? -10000 : 10000)) }),
  approaches: [{ code: { js: `
function bestStretch(nums) {
  let here = nums[0], best = nums[0];    //@ begin
  for (let i = 1; i < nums.length; i++) {
    const x = nums[i];
    if (here > 0) here += x;             //@ append
    else here = x;                       //@ anew
    best = Math.max(best, here);         //@ note
  }
  return best;                           //@ end
}
` } }],
}
