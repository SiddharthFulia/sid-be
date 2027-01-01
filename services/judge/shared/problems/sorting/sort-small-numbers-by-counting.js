// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'sortPoints',
    takes: {
      nums: { type: 'int[]', label: 'Points', min: 0, max: 1000, least: 0, upTo: 100000, most: 10 },
      k: { type: 'int', label: 'Most points possible', min: 0, max: 1000, most: 9 },
    },
    gives: 'int[]',
    valid({ nums, k }) {
      const over = nums.find((x) => x > k)
      return over === undefined ? undefined : `Points: ${over} is more than ${k}, the most points possible.`
    },
  },
  examples: [
    { in: { nums: [3, 1, 4, 0, 3, 1, 5, 3], k: 5 }, out: [0, 1, 1, 3, 3, 3, 4, 5], why: 'One entry with 0 points, two with 1, three with 3, one with 4 and one with 5. Nobody has 2.' },
    { in: { nums: [2, 0, 2], k: 4 }, out: [0, 2, 2], why: '3 and 4 would be possible, but do not occur.' },
    { in: { nums: [0, 0], k: 0 }, out: [0, 0], why: 'With k = 0 every entry is a 0.' },
  ],
  cases: [
    { name: 'Nobody took the test', in: { nums: [], k: 3 } },
    { name: 'One entry', in: { nums: [4], k: 7 } },
    { name: 'Everybody has the most points', in: { nums: [6, 6, 6], k: 6 } },
    { name: 'Everybody has 0 points', in: { nums: [0, 0, 0, 0], k: 9 } },
    { name: 'Only the lowest and the highest', in: { nums: [8, 0, 8, 0, 0], k: 8 } },
    { name: 'From many to few points', in: { nums: [5, 4, 3, 2, 1, 0], k: 5 } },
    { name: 'The largest k', in: { nums: [1000, 0, 999, 1000, 500], k: 1000 } },
  ],
  large: [1000, 100000],
  random(r, n) { const k = n === undefined ? r.int(0, 9) : 1000; return { nums: r.ints(n ?? r.int(0, 10), 0, k), k } },
  worst(n) { const k = Math.min(1000, n); return { nums: Array.from({ length: n }, (_, i) => (i * 7) % (k + 1)), k } },
  approaches: [{ code: { js: `
function sortPoints(nums, k) {
  const counts = Array(k + 1).fill(0);      //@ count
  for (const x of nums) counts[x]++;        //@ count
  const start = [];
  let place = 0;
  for (let score = 0; score <= k; score++) {
    start[score] = place;                   //@ start
    place += counts[score];                 //@ start
  }
  const result = Array(nums.length).fill(0);
  for (const x of nums) {
    result[start[x]] = x;                   //@ place
    start[x]++;                             //@ place
  }
  return result;                            //@ end
}
` } }],
}
