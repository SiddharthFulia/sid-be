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
  hidden: [
    { name: 'One score', in: { scores: [7] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'Rising', in: { scores: [3, 9, 12, 40] }, breaks: 'Code that sorts the numbers as if they were words.', catches: ['Forgets to move the old gold down', 'Sorts the numbers as if they were words'] },
    { name: 'Falling', in: { scores: [40, 12, 9, 3] }, breaks: 'Code that lets only the old gold become silver.', catches: ['Only the old gold can become silver', 'Sorts the numbers as if they were words'] },
    { name: 'One, two and three digits', in: { scores: [9, 100, 10] }, breaks: 'Code that sorts the numbers as if they were words, or that lets only the old gold become silver.', catches: ['Only the old gold can become silver', 'Sorts the numbers as if they were words'] },
    { name: 'Two gold medals, one silver', in: { scores: [6, 2, 6] }, breaks: 'Code that takes the last but one after sorting.', catches: ['Takes the last but one after sorting', 'Only the old gold can become silver'] },
    { name: 'Only zeros', in: { scores: [0, 0] }, breaks: 'Code that takes the last but one after sorting.', catches: ['Takes the last but one after sorting'] },
    { name: 'The second best comes last', in: { scores: [10, 60, 20, 60, 30] }, breaks: 'Code that lets only the old gold become silver, or that takes the last but one after sorting.', catches: ['Takes the last but one after sorting', 'Only the old gold can become silver'] },
    { name: 'Largest scores', in: { scores: [999999, 1000000, 0, 1000000] }, breaks: 'Code that forgets to move the old gold down.', catches: ['Takes the last but one after sorting', 'Forgets to move the old gold down', 'Sorts the numbers as if they were words'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Code that forgets to move the old gold down, or that takes the last but one after sorting.', catches: ['Takes the last but one after sorting', 'Forgets to move the old gold down'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Code that forgets to move the old gold down.', catches: ['Forgets to move the old gold down'] },
  ],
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
