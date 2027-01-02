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
  hidden: [
    { name: 'Only the 0', in: { nums: [0] }, breaks: 'Code that takes the largest number of the list for n.', catches: ['Looks only for a gap between two numbers', 'Takes the largest number of the list for n'] },
    { name: 'Only the 1', in: { nums: [1] }, breaks: 'Code that looks only for a gap between two numbers.', catches: ['Looks only for a gap between two numbers'] },
    { name: 'In order, the last one is missing', in: { nums: [0, 1, 2, 3, 4] }, breaks: 'Code that takes the largest number of the list for n, or that looks only for a gap between two numbers.', catches: ['Looks only for a gap between two numbers', 'Takes the largest number of the list for n'] },
    { name: 'In order, the first one is missing', in: { nums: [1, 2, 3, 4, 5] }, breaks: 'Code that looks only for a gap between two numbers.', catches: ['Looks only for a gap between two numbers'] },
    { name: 'Backwards, a gap in the middle', in: { nums: [6, 5, 4, 2, 1, 0] }, breaks: 'Code that relies on the list being in order.', catches: ['Relies on the list being in order'] },
    { name: 'The gap is right after the 0', in: { nums: [3, 0, 2, 4] }, breaks: 'Code that relies on the list being in order.', catches: ['Relies on the list being in order'] },
    { name: 'The gap is right before the end', in: { nums: [0, 3, 1, 5, 2] }, breaks: 'Code that relies on the list being in order.', catches: ['Relies on the list being in order'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Ways that are right but too slow. “Search the list for each number” runs out of time here in Python.', catches: ['search-each: python', 'Relies on the list being in order'], near: ['search-each: js, java, cpp'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Search the list for each number” runs out of time here in some languages.', catches: ['search-each: js, python', 'Looks only for a gap between two numbers', 'Takes the largest number of the list for n', 'Relies on the list being in order'], near: ['search-each: java, cpp'] },
  ],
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
