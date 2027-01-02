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
  hidden: [
    { name: 'One child has no partner', in: { forms: [11] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'Two that differ nowhere', in: { forms: [6, 6] }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'Everybody said no', in: { forms: [0, 0, 0, 0] }, breaks: 'Code that counts the pairs of people instead of the answers in which they differ.' },
    { name: 'One yes for each child', in: { forms: [1, 2, 4, 8] }, breaks: 'Code that compares only neighbours in the list.', catches: ['Compares only neighbours in the list', 'Counts each question with mixed answers once', 'Counts every pair from both sides'] },
    { name: 'Half and half', in: { forms: [7, 0, 7, 0, 7, 0] }, breaks: 'Code that counts each question with mixed answers once.', catches: ['Compares only neighbours in the list', 'Counts each question with mixed answers once', 'Counts every pair from both sides'] },
    { name: 'One against all others', in: { forms: [31, 0, 0, 0, 0] }, breaks: 'Code that counts every pair from both sides.', catches: ['Compares only neighbours in the list', 'Counts each question with mixed answers once', 'Counts every pair from both sides'] },
    { name: 'Only the highest question', in: { forms: [536870912, 0, 536870912] }, breaks: 'Code that counts each question with mixed answers once, or that counts every pair from both sides.', catches: ['Counts each question with mixed answers once', 'Counts every pair from both sides'] },
    { name: 'The largest numbers', in: { forms: [1000000000, 999999999, 0, 1] }, breaks: 'Code that compares only neighbours in the list, or that counts each question with mixed answers once.', catches: ['Compares only neighbours in the list', 'Counts each question with mixed answers once', 'Counts every pair from both sides'] },
    { name: 'Two camps of 25,000', size: 50000, make: (r, n) => ({ forms: range(0, n).map((i) => (i % 2 ? 536870911 : 0)) }), breaks: 'Code that adds up in 32 bits. 625 million pairs differ at 29 questions each.', catches: ['every-pair', 'Adds up in 32 bits'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Ways that are right but too slow. “Compare every pair” runs out of time here.', catches: ['every-pair', 'Compares only neighbours in the list', 'Counts each question with mixed answers once', 'Counts every pair from both sides', 'Adds up in 32 bits'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Compare every pair” runs out of time here.', catches: ['every-pair', 'Compares only neighbours in the list', 'Counts each question with mixed answers once', 'Counts every pair from both sides', 'Adds up in 32 bits'] },
  ],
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
