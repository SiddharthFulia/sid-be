// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'differentAnswers',
    takes: { forms: { type: 'int[]', label: 'Forms of the children', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 6 } },
    gives: 'long',
  },
  examples: [
    { in: { forms: [12, 6, 4, 14, 5] }, out: 16, why: 'There are ten pairs. 12 and 6 differ at two questions, 14 and 5 at three, and all ten together make 16.' },
    { in: { forms: [9, 9, 9] }, out: 0, why: 'All three have given the same answers, so no pair differs anywhere.' },
    { in: { forms: [0, 15] }, out: 4, why: 'One child said no four times, the other one yes four times. There is only this one pair.' },
  ],
  cases: [
    { name: 'One child has no partner', in: { forms: [11] } },
    { name: 'Two that differ nowhere', in: { forms: [6, 6] } },
    { name: 'Everybody said no', in: { forms: [0, 0, 0, 0] } },
    { name: 'One yes for each child', in: { forms: [1, 2, 4, 8] } },
    { name: 'Half and half', in: { forms: [7, 0, 7, 0, 7, 0] } },
    { name: 'One against all others', in: { forms: [31, 0, 0, 0, 0] } },
    { name: 'Only the highest question', in: { forms: [536870912, 0, 536870912] } },
    { name: 'The largest numbers', in: { forms: [1000000000, 999999999, 0, 1] } },
  ],
  large: [1000, 50000, 100000],
  random: (r, n) => ({ forms: r.ints(n ?? r.int(1, 6), 0, n ? 1000000000 : 15) }),
  worst: (n) => ({ forms: range(0, n).map((i) => (i * 19993) % 1000000000) }),
  approaches: [{ code: { js: `
function differentAnswers(forms) {
  let total = 0;                              //@ begin
  for (let place = 0; place < 30; place++) {
    let ones = 0;
    for (const form of forms) {
      ones += (form >> place) & 1;            //@ column
    }
    total += (forms.length - ones) * ones;    //@ add
  }
  return total;                               //@ done
}
` } }],
}
