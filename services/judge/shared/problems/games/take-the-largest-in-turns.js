// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
export default {
  level: 'easy',
  sections: ['sorting', 'greedy'],
  call: {
    name: 'leadOfNora',
    takes: { worth: { type: 'int[]', label: 'Worth of each thing', min: -10000, max: 10000, least: 1, upTo: 200000, most: 7 } },
    gives: 'int',
  },
  examples: [
    { in: { worth: [3, 8, -2, 5] }, out: 8, why: 'Nora takes the 8, Emil the 5, Nora the 3, and the −2 is left for Emil. She has 11 and he has 3.' },
    { in: { worth: [6, -4, 6] }, out: -4, why: 'Each of them takes a 6. Then only the −4 is left, and it is Nora’s turn.' },
    { in: { worth: [-9, -1] }, out: 8, why: 'Nora takes the thing that costs 1, and Emil has to pay the 9. −1 − (−9) = 8.' },
  ],
  hidden: [
    { name: 'One thing that costs money', in: { worth: [-7] }, breaks: 'Leaving it where it is. Nobody may pass, so Nora has to pay the 7.', catches: ['Leaves what costs money'] },
    { name: 'Two things', in: { worth: [2, 9] }, breaks: 'Dealing them out as they stand in the list, or the smallest one first. Nora takes the 9.', catches: ['Takes them as they stand in the list', 'Takes the smallest one first'] },
    { name: 'Nothing but costs', in: { worth: [-3, -8, -5, -1] }, breaks: 'Beginning with the largest amount without looking at the sign. Nora wants the −1 and not the −8.', catches: ['Goes by the amount without the sign', 'Leaves what costs money'] },
    { name: 'A large cost among small gains', in: { worth: [4, -9, 2, 1] }, breaks: 'Taking the −9 for a large number. It is the last thing anybody wants, and it is left for Emil.', catches: ['Goes by the amount without the sign'] },
    { name: 'Numbers of different length', in: { worth: [7, 30, 100, 25] }, breaks: 'Sorting the numbers as texts. Then 7 comes before 30, and 100 is the last one.', catches: ['Sorts the numbers as texts'] },
    { name: 'All the same', in: { worth: [5, 5, 5, 5, 5] }, breaks: 'Returning the sum of Nora’s things. She has 15, but her lead is only 5.', catches: ['Returns the sum of Nora'] },
    { name: 'Falling already', in: { worth: [9, 6, 6, 2, 0, -3] }, breaks: 'A sorting that turns a list around which is in the right order already.', catches: ['Takes the smallest one first'] },
    { name: 'Nine things', size: 9, make: (r, n) => ({ worth: r.ints(n, -60, 99) }), breaks: 'A rule that only works for two, three or four things. This one is small enough to try all orders.' },
    { name: 'Most things, rising', size: 200000, make: (r, n) => ({ worth: upTo(n).map((i) => -10000 + Math.floor((i * 20000) / n)) }), breaks: 'Searching through the whole list for the largest thing in each turn, or trying all orders.', catches: ['try-every-choice', 'Returns the sum of Nora'] },
    { name: 'Most things, two kinds only', size: 200000, make: (r, n) => ({ worth: upTo(n).map((i) => (i % 2 ? 10000 : -10000)) }), breaks: 'Dealing in the order of the list. Nora would get all the costs. In fact both get the same.', catches: ['try-every-choice', 'Takes them as they stand in the list'] },
    { name: 'Most things, by chance', size: 200000, make: 'random', breaks: 'Mistakes that need many numbers of both signs to show.', catches: ['try-every-choice', 'Goes by the amount without the sign', 'Sorts the numbers as texts'] },
  ],
  random: (r, n = r.int(1, 6)) => ({ worth: r.ints(n, n > 9 ? -10000 : -12, n > 9 ? 10000 : 20) }),
  worst: (n) => ({ worth: upTo(n).map((i) => ((i * 7919) % 20001) - 10000) }),
  approaches: [{ code: { js: `
function leadOfNora(worth) {
  const things = [...worth].sort((a, b) => b - a);   //@ sort
  let lead = 0;                                      //@ begin
  for (let i = 0; i < things.length; i++) {
    if (i % 2 === 0) lead += things[i];              //@ nora
    else lead -= things[i];                          //@ emil
  }
  return lead;                                       //@ end
}
` } }],
}
