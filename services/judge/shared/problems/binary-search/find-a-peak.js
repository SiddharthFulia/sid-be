// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'findPeak',
    takes: { nums: { type: 'int[]', label: 'Heights along the trail', min: 0, max: 1000000, least: 1, upTo: 100000, most: 10 } },
    gives: 'int',
    valid: ({ nums }) => nums.some((x, i) => i && x === nums[i - 1]) ? 'Heights along the trail: two neighbours may not be equal.' : undefined,
  },
  examples: [
    { in: { nums: [3, 6, 9, 4, 7, 12, 5] }, out: 5, why: 'The 12 at place 5 is higher than 7 and 5. Place 2 with its 9 is a peak too and just as right.' },
    { in: { nums: [2, 5, 8, 11] }, out: 3, why: 'The trail only rises. Behind its end counts as lower, so the last place is a peak.' },
    { in: { nums: [10, 6, 1] }, out: 0, why: 'Here the beginning is the peak.' },
  ],
  cases: [
    { name: 'One place', in: { nums: [4] } },
    { name: 'Two places, up', in: { nums: [1, 2] } },
    { name: 'Two places, down', in: { nums: [2, 1] } },
    { name: 'A single mountain', in: { nums: [1, 3, 8, 15, 11, 6, 2] } },
    { name: 'A valley, peaks at both ends', in: { nums: [9, 5, 2, 4, 7] } },
    { name: 'Up and down all the time', in: { nums: [1, 6, 2, 7, 3, 8, 4, 9] } },
    { name: 'Down, with a last step up', in: { nums: [20, 16, 11, 7, 5, 6] } },
    { name: 'Peak right after the beginning', in: { nums: [5, 6, 4, 3, 2, 1, 0] } },
    { name: 'Up in the middle, low at the end', in: { nums: [6, 1, 5, 9, 2] } },
    { name: 'Lowest and highest values', in: { nums: [0, 1000000, 999999] } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 10)) {
    const top = n > 10 ? 1000000 : 14
    let before = -1
    return { nums: r.list(n, () => { let x = r.int(0, top); if (x === before) x = (x + 1) % (top + 1); before = x; return x }) }
  },
  worst: (n) => ({ nums: range(0, n) }),
  same: (got, want, { nums }) => Number.isInteger(got) && got >= 0 && got < nums.length
    && (got === 0 || nums[got - 1] < nums[got]) && (got === nums.length - 1 || nums[got + 1] < nums[got]),
  approaches: [{ code: { js: `
function findPeak(nums) {
  let lo = 0, hi = nums.length - 1;         //@ begin
  while (lo < hi) {
    const middle = (lo + hi) >> 1;
    if (nums[middle] < nums[middle + 1]) lo = middle + 1;   //@ up
    else hi = middle;                       //@ down
  }
  return lo;                                //@ done
}
` } }],
}
