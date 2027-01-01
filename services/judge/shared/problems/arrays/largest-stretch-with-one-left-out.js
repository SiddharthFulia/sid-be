// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['dp-sequences'],
  call: {
    name: 'mostFun',
    takes: { fun: { type: 'int[]', label: 'Fun per episode', min: -10000, max: 10000, least: 1, upTo: 50000, most: 8 } },
    gives: 'int',
  },
  examples: [
    { in: { fun: [3, -5, 4, 2, -7, 5, -1] }, out: 11, why: 'Begin at episode 2, skip the −7 and stop after the 5: 4 + 2 + 5 = 11. Without a skip 4 + 2 = 6 would be the most.' },
    { in: { fun: [6, -2, 5, -4, 7] }, out: 16, why: '6 − 2 + 5 + 7 = 16. You can skip the −4 but not the −2 as well, so that one has to be watched.' },
    { in: { fun: [-4, -2, -6] }, out: -2, why: 'One episode has to be watched. The −2 is the least bad one.' },
    { in: { fun: [2, 5, 1] }, out: 8, why: 'You may skip, but you do not have to. Here every episode is fun.' },
  ],
  cases: [
    { name: 'A single bad episode', in: { fun: [-3] } },
    { name: 'Bad ones only, the best at the end', in: { fun: [-9, -8, -1] } },
    { name: 'A skip between two good ones', in: { fun: [5, -9, 5] } },
    { name: 'The bad one is cheap enough to watch', in: { fun: [7, -1, 7, -8, 7] } },
    { name: 'The first good one is not worth a skip', in: { fun: [1, -6, 9, 8] } },
    { name: 'Zeros', in: { fun: [0, -2, 0] } },
    { name: 'The second gap is worse', in: { fun: [4, -3, 5, -10, 6, 2] } },
    { name: 'Two bad ones side by side', in: { fun: [8, -2, -3, 8] } },
    { name: 'The largest numbers', in: { fun: [10000, -10000, 10000, 10000] } },
  ],
  large: [1000, 50000],
  random: (r, n = r.int(1, 8)) => ({ fun: n > 8 ? r.ints(n, -10000, r.pick([3000, 9000, 10000])) : r.ints(n, -9, 7) }),
  worst: (n) => ({ fun: range(0, n).map((i) => (i % 3 === 2 ? -4 : 3)) }),
  approaches: [{ code: { js: `
function mostFun(fun) {
  let whole = fun[0], one = fun[0], best = fun[0];   //@ begin
  for (let i = 1; i < fun.length; i++) {
    one = Math.max(one + fun[i], whole);             //@ bob
    whole = Math.max(whole, 0) + fun[i];             //@ ann
    best = Math.max(best, one, whole);               //@ best
  }
  return best;                                       //@ end
}
` } }],
}
