// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['arrays'],
  call: {
    name: 'longestRisingStretch',
    takes: { levels: { type: 'int[]', label: 'Level on each day', min: 0, max: 10000, least: 1, upTo: 100000, most: 10 } },
    gives: 'int',
  },
  examples: [
    { in: { levels: [4, 6, 7, 3, 5, 8, 9, 9] }, out: 4, why: '3, 5, 8 and 9 rise. The second 9 is not higher than the first, so the stretch ends before it.' },
    { in: { levels: [6, 2, 3, 5] }, out: 3, why: '2, 3, 5 is the longest one, and it goes on up to the last day.' },
    { in: { levels: [8, 8, 7] }, out: 1, why: 'The level never rises, so no stretch has more than one day.' },
  ],
  cases: [
    { name: 'One day', in: { levels: [7] } },
    { name: 'Rising every day', in: { levels: [1, 2, 4, 8, 16] } },
    { name: 'Falling every day', in: { levels: [9, 6, 4, 1] } },
    { name: 'The same level every day', in: { levels: [5, 5, 5, 5] } },
    { name: 'The longest one is at the front', in: { levels: [1, 2, 3, 4, 2, 3] } },
    { name: 'The longest one is at the end', in: { levels: [3, 4, 1, 2, 5, 6] } },
    { name: 'A pause in the middle', in: { levels: [1, 2, 3, 3, 4, 5] } },
    { name: 'Up and down in turn', in: { levels: [2, 6, 1, 7, 3, 8] } },
    { name: 'Lowest and highest level', in: { levels: [0, 10000, 0, 10000] } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 10)) => ({ levels: r.ints(n, 0, n > 10 ? 10000 : r.pick([4, 9, 20])) }),
  worst: (n) => ({ levels: range(0, n).map((i) => i % 10001) }),
  approaches: [{ code: { js: `
function longestRisingStretch(levels) {
  let run = 1, best = 1;                         //@ begin
  for (let i = 1; i < levels.length; i++) {
    if (levels[i] > levels[i - 1]) {
      run++;                                     //@ longer
    } else {
      run = 1;                                   //@ again
    }
    best = Math.max(best, run);                  //@ best
  }
  return best;                                   //@ end
}
` } }],
}
