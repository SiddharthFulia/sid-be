// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['sorting'],
  call: {
    name: 'silverScore',
    takes: { scores: { type: 'int[]', label: 'Scores', min: 0, max: 1000000, least: 1, upTo: 100000, most: 8 } },
    gives: 'int',
  },
  examples: [
    { in: { scores: [28, 42, 31, 47, 39, 47, 36] }, out: 42, why: '47 is the highest score, and both who reached it get gold. The highest score below 47 is 42.' },
    { in: { scores: [50, 20, 35] }, out: 35, why: 'The first score wins gold. Of the two others 35 is the higher one.' },
    { in: { scores: [15, 15, 15] }, out: -1, why: 'Three gold medals. There is no lower score, so nobody gets silver.' },
    { in: { scores: [0, 8] }, out: 0, why: '0 is a score like any other, and here it is enough for silver.' },
  ],
  cases: [
    { name: 'One score', in: { scores: [7] } },
    { name: 'Rising', in: { scores: [3, 9, 12, 40] } },
    { name: 'Falling', in: { scores: [40, 12, 9, 3] } },
    { name: 'One, two and three digits', in: { scores: [9, 100, 10] } },
    { name: 'Two gold medals, one silver', in: { scores: [6, 2, 6] } },
    { name: 'Only zeros', in: { scores: [0, 0] } },
    { name: 'The second best comes last', in: { scores: [10, 60, 20, 60, 30] } },
    { name: 'Largest scores', in: { scores: [999999, 1000000, 0, 1000000] } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 8)) {
    const far = n > 8 ? 1000000 : r.pick([3, 12, 120])
    const scores = r.ints(n, 0, far), top = scores.reduce((a, b) => Math.max(a, b), 0)
    if (r.chance(0.4)) scores[r.int(0, n - 1)] = top
    return { scores }
  },
  worst: (n) => ({ scores: range(0, n) }),
  approaches: [{ code: { js: `
function silverScore(scores) {
  let gold = -1, silver = -1;              //@ start
  for (const x of scores) {
    if (x > gold) {                        //@ beat
      silver = gold;                       //@ beat
      gold = x;                            //@ beat
    } else if (x < gold && x > silver) {   //@ between
      silver = x;                          //@ second
    }
  }
  return silver;                           //@ end
}
` } }],
}
