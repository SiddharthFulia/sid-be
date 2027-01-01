// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const countsOf = (nums) => { const counts = new Map(); for (const x of nums) counts.set(x, (counts.get(x) ?? 0) + 1); return counts }
const clearCuts = (nums) => { const c = [...countsOf(nums).values()].sort((a, b) => b - a); return c.map((_, i) => i + 1).filter((k) => c[k - 1] !== c[k]) }
export default {
  level: 'medium',
  call: {
    name: 'mostFrequent',
    takes: {
      nums: { type: 'int[]', label: 'Numbers', min: -1000000, max: 1000000, least: 1, upTo: 100000, most: 12 },
      k: { type: 'int', label: 'How many, k', min: 1, max: 100000 },
    },
    gives: 'int[]',
    valid({ nums, k }) {
      const different = countsOf(nums).size
      if (k > different) return `k: there are only ${different} different values.`
      if (!clearCuts(nums).includes(k)) return `With k = ${k} there is a tie: the next value occurs just as often. Try another k.`
    },
  },
  same: 'any order',
  examples: [
    { in: { nums: [5, 7, 3, 7, 9, 3, 7, 9], k: 3 }, out: [7, 3, 9], why: '7 occurs three times, 3 and 9 twice each. 5 is there only once, so it is the one left out.' },
    { in: { nums: [12, 40, 12, 8, 40, 12], k: 1 }, out: [12], why: '12 occurs three times. That 40 is the larger number does not matter.' },
    { in: { nums: [-2, 6, -2], k: 2 }, out: [-2, 6], why: 'There are only two different values, so both belong to the answer.' },
  ],
  cases: [
    { name: 'One number', in: { nums: [4], k: 1 } },
    { name: 'All different, all wanted', in: { nums: [3, 1, 2], k: 3 } },
    { name: 'Only one value', in: { nums: [6, 6, 6, 6], k: 1 } },
    { name: 'Equal counts inside the answer', in: { nums: [1, 2, 3, 3, 2, 1, 4], k: 3 } },
    { name: 'The rarest value is the largest', in: { nums: [1, 1, 1, 2, 2, 9], k: 2 } },
    { name: 'Equal values far apart', in: { nums: [8, 5, 5, 8, 2, 8], k: 1 } },
    { name: 'Smallest and largest numbers', in: { nums: [1000000, -1000000, 1000000, 0, -1000000], k: 2 } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 12)) {
    const far = n > 12 ? Math.ceil(n / 8) : 5, nums = r.ints(n, r.chance(0.8) ? 0 : -far, far)
    return { nums, k: r.pick(clearCuts(nums)) }
  },
  worst(n) {
    const different = Math.ceil((2 * n) / 3)
    return { nums: range(0, n).map((i) => (i < different ? i : 2 * different - 1 - i)), k: Math.max(1, n - different) }
  },
  approaches: [{ code: { js: `
function mostFrequent(nums, k) {
  const counts = new Map();
  for (const x of nums) {                              //@ count
    counts.set(x, (counts.get(x) ?? 0) + 1);           //@ count
  }
  const buckets = Array.from({ length: nums.length + 1 }, () => []);   //@ count
  for (const [x, count] of counts) {                   //@ throw
    buckets[count].push(x);                            //@ throw
  }
  const answer = [];
  let count = nums.length;
  while (answer.length < k) {                          //@ empty
    for (const x of buckets[count]) answer.push(x);    //@ collect
    count--;                                           //@ empty
  }
  return answer;                                       //@ end
}
` } }],
}
