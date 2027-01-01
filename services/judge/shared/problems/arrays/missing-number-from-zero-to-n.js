// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['numbers', 'bits'],
  call: {
    name: 'findMissing',
    takes: { nums: { type: 'int[]', label: 'Numbers', min: 0, max: 100000, least: 1, upTo: 100000, most: 9 } },
    gives: 'int',
    valid({ nums }) {
      const far = nums.find((x) => x > nums.length)
      if (far !== undefined) return `Numbers: with ${nums.length} numbers the largest possible one is ${nums.length}, not ${far}.`
      if (new Set(nums).size !== nums.length) return 'Numbers: each number may come only once.'
    },
  },
  examples: [
    { in: { nums: [5, 2, 0, 6, 1, 4] }, out: 3, why: 'There are 6 numbers, so all from 0 to 6 should be there. Only the 3 is not.' },
    { in: { nums: [1, 0, 2] }, out: 3, why: '3 numbers, so 0 to 3. Inside the list there is no gap, the last number is missing.' },
    { in: { nums: [2, 1, 3] }, out: 0, why: 'The 0 belongs to the numbers too, and here it is the one that is missing.' },
  ],
  cases: [
    { name: 'Only the 0', in: { nums: [0] } },
    { name: 'Only the 1', in: { nums: [1] } },
    { name: 'In order, the last one is missing', in: { nums: [0, 1, 2, 3, 4] } },
    { name: 'In order, the first one is missing', in: { nums: [1, 2, 3, 4, 5] } },
    { name: 'Backwards, a gap in the middle', in: { nums: [6, 5, 4, 2, 1, 0] } },
    { name: 'The gap is right after the 0', in: { nums: [3, 0, 2, 4] } },
    { name: 'The gap is right before the end', in: { nums: [0, 3, 1, 5, 2] } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 8)) {
    const out = r.int(0, n)
    return { nums: r.shuffle(range(0, n + 1).filter((x) => x !== out)) }
  },
  worst: (n) => ({ nums: range(0, n).reverse() }),
  approaches: [{ code: { js: `
function findMissing(nums) {
  const n = nums.length;
  let left = n * (n + 1) / 2;    //@ full
  for (const number of nums) {
    left -= number;              //@ take
  }
  return left;                   //@ end
}
` } }],
}
