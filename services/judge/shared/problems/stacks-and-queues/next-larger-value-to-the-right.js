// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'nextLarger',
    takes: { nums: { type: 'int[]', label: 'Numbers', min: 0, max: 1000000000, least: 0, upTo: 100000, most: 10 } },
    gives: 'int[]',
  },
  examples: [
    { in: { nums: [5, 3, 3, 4, 8, 2, 6] }, out: [8, 4, 4, 8, -1, 6, -1], why: 'Both 3 find the 4, the 5 and the 4 have to look on to the 8. Nothing larger than 8 follows, and nothing at all follows the 6.' },
    { in: { nums: [7, 5, 2] }, out: [-1, -1, -1], why: 'The numbers only fall, so nobody finds a larger one.' },
    { in: { nums: [2, 6, 2, 9] }, out: [6, 9, 9, -1], why: 'The first larger one counts. For the first 2 that is 6, for the second one 9.' },
  ],
  cases: [
    { name: 'Empty list', in: { nums: [] } },
    { name: 'One number', in: { nums: [4] } },
    { name: 'All the same', in: { nums: [2, 2, 2, 2] } },
    { name: 'Rising all the way', in: { nums: [1, 2, 3, 4, 5, 6] } },
    { name: 'One large number ends the wait of all', in: { nums: [9, 7, 5, 3, 1, 12] } },
    { name: 'Larger than the last, not than the first', in: { nums: [6, 2, 4, 1, 5] } },
    { name: 'The largest comes first', in: { nums: [9, 1, 2, 1, 3] } },
    { name: 'Up and down', in: { nums: [1, 5, 2, 6, 3, 7, 4] } },
    { name: 'The same number finds different ones', in: { nums: [3, 4, 3, 7, 3] } },
    { name: 'Smallest and largest values', in: { nums: [0, 1000000000, 0, 999999999] } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(0, 10)) => ({ nums: r.ints(n, 0, n > 10 ? 999 : r.pick([3, 9, 20])) }),
  worst: (n) => ({ nums: Array.from({ length: n }, (_, i) => n - i) }),
  approaches: [{ code: { js: `
function nextLarger(nums) {
  const answer = Array(nums.length).fill(-1);    //@ begin
  const waiting = [];                            //@ begin
  for (let i = 0; i < nums.length; i++) {
    while (waiting.length && nums[waiting.at(-1)] < nums[i]) {   //@ answer
      answer[waiting.pop()] = nums[i];           //@ answer
    }
    waiting.push(i);                             //@ wait
  }
  return answer;                                 //@ end
}
` } }],
}
