// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const times = (list) => list.reduce((a, b) => a * b, 1)
const MOST = 1000000000
export default {
  level: 'medium',
  call: {
    name: 'productOfOthers',
    takes: { nums: { type: 'int[]', label: 'Numbers', min: -100, max: 100, least: 2, upTo: 100000, most: 8 } },
    gives: 'int[]',
    valid: ({ nums }) => (Math.abs(times(nums.filter((x) => x !== 0))) > MOST ? 'Numbers: multiplied together they go beyond 1,000,000,000.' : undefined),
  },
  examples: [
    { in: { nums: [3, 2, -1, 4, 5] }, out: [-40, -60, 120, -30, -24], why: 'The first entry leaves out the 3: 2 · −1 · 4 · 5 = −40. The third leaves out the −1, so it is the only one above 0.' },
    { in: { nums: [6, 0, 2, 5] }, out: [0, 60, 0, 0], why: 'Only the place of the 0 has no 0 among the others: 6 · 2 · 5 = 60.' },
    { in: { nums: [4, 0, 7, 0] }, out: [0, 0, 0, 0], why: 'Two zeros: whichever number is left out, a 0 remains among the others.' },
  ],
  hidden: [
    { name: 'Two numbers', in: { nums: [7, 3] }, breaks: 'Code that lets the number join before its own place is written.', catches: ['Lets the number join before its own place is written'] },
    { name: 'Two zeros and nothing else', in: { nums: [0, 0] }, breaks: 'Code that leaves out the zeros, and forgets that there may be two.', catches: ['Divides the whole product by each number', 'Leaves out the zeros, and forgets that there may be two'] },
    { name: 'More zeros than numbers', in: { nums: [0, 0, 3, 0] }, breaks: 'Code that divides the whole product by each number.', catches: ['Divides the whole product by each number', 'Leaves out the zeros, and forgets that there may be two', 'Multiplies only the two neighbours'] },
    { name: 'Zero at the start', in: { nums: [0, 4, 5] }, breaks: 'Code that multiplies only the two neighbours.', catches: ['Divides the whole product by each number', 'Multiplies only the two neighbours', 'Lets the number join before its own place is written'] },
    { name: 'Zero at the end', in: { nums: [4, 5, 0] }, breaks: 'Code that divides the whole product by each number, or that multiplies only the two neighbours.', catches: ['Divides the whole product by each number', 'Multiplies only the two neighbours', 'Lets the number join before its own place is written'] },
    { name: 'All ones', in: { nums: [1, 1, 1, 1] }, breaks: 'Code that adds where it should multiply: then each answer would be 3.' },
    { name: 'An odd number of minus signs', in: { nums: [-1, -2, -3, 2] }, breaks: 'Code that lets the number join before its own place is written, or that multiplies only the two neighbours.', catches: ['Multiplies only the two neighbours', 'Lets the number join before its own place is written'] },
    { name: 'Largest numbers', in: { nums: [100, -100, 100, 100] }, breaks: 'Code that lets the number join before its own place is written, or that multiplies only the two neighbours.', catches: ['Multiplies only the two neighbours', 'Lets the number join before its own place is written'] },
    { name: 'Smaller towards the end', in: { nums: [5, 4, 3, 2] }, breaks: 'Code that lets the number join before its own place is written, or that multiplies only the two neighbours.', catches: ['Multiplies only the two neighbours', 'Lets the number join before its own place is written'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Ways that are right but too slow. “Multiply again for each place” runs out of time here.', catches: ['each-place', 'Multiplies only the two neighbours', 'Lets the number join before its own place is written'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Multiply again for each place” runs out of time here.', catches: ['each-place', 'Multiplies only the two neighbours', 'Lets the number join before its own place is written'] },
  ],
  random(r, n = r.int(2, 7)) {
    const many = n > 7, nums = many ? r.list(n, () => r.pick([1, 1, -1])) : r.list(n, () => r.pick([1, 2, 3, 4, 5, -1, -2, -3, 2, 3]))
    if (many) for (let i = 0; i < 9; i++) nums[r.int(0, n - 1)] = r.pick([2, 3, -4, 5])
    if (r.chance(0.3)) nums[r.int(0, n - 1)] = 0
    return { nums }
  },
  worst: (n) => ({ nums: Array.from({ length: n }, (_, i) => (i % Math.ceil(n / 8) === 1 ? 7 : i % 2 ? -1 : 1)) }),
  approaches: [{ code: { js: `
function productOfOthers(nums) {
  const answer = Array(nums.length);
  let before = 1;                                 //@ begin
  for (let i = 0; i < nums.length; i++) {
    answer[i] = before;                           //@ forward
    before *= nums[i];                            //@ forward
  }
  let after = 1;                                  //@ turn
  for (let i = nums.length - 1; i >= 0; i--) {
    answer[i] *= after;                           //@ back
    after *= nums[i];                             //@ back
  }
  return answer;                                  //@ end
}
` } }],
}
