// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['binary-search'],
  call: {
    name: 'longestRise',
    takes: { nums: { type: 'int[]', label: 'Numbers', min: -1000000, max: 1000000, least: 1, upTo: 50000, most: 12 } },
    gives: 'int',
  },
  examples: [
    { in: { nums: [6, 2, 8, 4, 5, 1, 7] }, out: 4, why: '2, 4, 5, 7 rises and has four numbers. No selection of five does.' },
    { in: { nums: [9, 7, 4, 1] }, out: 1, why: 'The numbers only fall. Any single one is the best there is.' },
    { in: { nums: [3, 3, 3] }, out: 1, why: 'Equal numbers do not rise.' },
  ],
  cases: [
    { name: 'One number', in: { nums: [5] } },
    { name: 'Rising all the way', in: { nums: [1, 2, 3, 4, 5, 6] } },
    { name: 'The best one ends early', in: { nums: [1, 2, 3, 4, 0, 1] } },
    { name: 'Equal numbers between', in: { nums: [2, 2, 3, 3, 4, 4] } },
    { name: 'Smallest and largest', in: { nums: [-1000000, 0, 1000000, -1000000, 1000000] } },
  ],
  large: [1000, 50000],
  random: (r, n = r.int(1, 11)) => ({ nums: r.ints(n, -9, Math.min(1000000, Math.max(30, 5 * n))) }),
  worst: (n) => ({ nums: Array.from({ length: n }, (_, i) => i) }),
  approaches: [{ code: { js: `
function longestRise(nums) {
  const tails = [];                              //@ begin
  for (const x of nums) {
    let place = 0, end = tails.length;           //@ search
    while (place < end) {                        //@ search
      const middle = (place + end) >> 1;         //@ search
      if (tails[middle] < x) place = middle + 1; //@ search
      else end = middle;                         //@ search
    }
    if (place === tails.length) tails.push(x);   //@ append
    else tails[place] = x;                       //@ replace
  }
  return tails.length;                           //@ end
}
` } }],
}
