// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['dp-sequences'],
  call: {
    name: 'bestAfterTurn',
    takes: { wagons: { type: 'int[]', label: 'Points of the wagons', min: -10000, max: 10000, least: 1, upTo: 200000, most: 8 } },
    gives: 'int',
  },
  examples: [
    { in: { wagons: [3, -1, 4, -9, 5, 2] }, out: 13, why: 'Turn the last three wagons round. The train is then 3, −1, 4, 2, 5, −9, and its first five wagons bring 13. Without a turn the best is 5 + 2 = 7.' },
    { in: { wagons: [4, -1, 4] }, out: 8, why: 'Turn the last two wagons round, and both 4s hang together.' },
    { in: { wagons: [-5, -2, -7] }, out: -2, why: 'You have to choose at least one wagon, and turning changes no number. The −2 alone is the best.' },
  ],
  hidden: [
    { name: 'One wagon below zero', in: { wagons: [-3] }, breaks: 'Beginning with a best sum of 0. At least one wagon has to be chosen, and there is only this one.', catches: ['Starts with a best sum of 0', 'Always takes two stretches'] },
    { name: 'All below zero', in: { wagons: [-4, -9, -2, -6] }, breaks: 'Taking two stretches in any case. A second one only makes it worse here.', catches: ['Always takes two stretches', 'Starts with a best sum of 0'] },
    { name: 'One good wagon', in: { wagons: [-3, 9, -5] }, breaks: 'The same with a good wagon in the middle. The best is this one alone, without a turn.', catches: ['Always takes two stretches'] },
    { name: 'All above zero', in: { wagons: [2, 3, 1] }, breaks: 'Two stretches that meet at a cut and both count the wagon there.', catches: ['Counts the wagon at the cut twice'] },
    { name: 'Good wagons at both ends', in: { wagons: [7, -9, -9, 8] }, breaks: 'Looking only at the train as it stands. Turning the last three wagons brings the 8 next to the 7.', catches: ['Leaves the train as it is'] },
    { name: 'Three good ones, two gaps', in: { wagons: [6, -2, 5, -2, 7] }, breaks: 'Adding up everything above zero. One turn closes one gap, so one −2 has to come along.', catches: ['Adds up everything above zero', 'Takes the best stretch, then the best of the rest'] },
    { name: 'The best one is in the way', in: { wagons: [8, -3, 9, -20, 1] }, breaks: 'Taking the best stretch first and then the best of what is left. 8 − 3 + 9 is the best one, but 8 and 9 apart bring more.', catches: ['Takes the best stretch, then the best of the rest'] },
    { name: 'Zeros', in: { wagons: [0, -1, 0, -1] }, breaks: 'Adding a second stretch without need. Two zeros and one zero are worth the same.' },
    { name: 'Largest size, 10,000 everywhere', size: 200000, make: (r, n) => ({ wagons: Array(n).fill(10000) }), want: ({ wagons }) => wagons.length * 10000, breaks: 'Trying every turn. No turn changes anything here, and the whole train brings 2 billion.', catches: ['every-turn', 'Counts the wagon at the cut twice'] },
    { name: 'Largest size, -10,000 everywhere', size: 200000, make: (r, n) => ({ wagons: Array(n).fill(-10000) }), want: () => -10000, breaks: 'A start value that is too large. Every single wagon is as bad as it can be.', catches: ['every-turn', 'Starts with a best sum of 0', 'Always takes two stretches'] },
    { name: 'Largest size, a bad pair in the middle', size: 200000, make: (r, n) => ({ wagons: range(0, n).map((i) => (i === n >> 1 || i === (n >> 1) - 1 ? -10000 : 10000)) }), want: ({ wagons }) => (wagons.length - 2) * 10000, breaks: 'Taking the best stretch first. That is the whole train with the two bad wagons, and nothing is left for a second one.', catches: ['every-turn', 'Takes the best stretch, then the best of the rest', 'Leaves the train as it is'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Trying every turn, and every rule that looks at only one good place in the train.', catches: ['every-turn', 'Leaves the train as it is', 'Adds up everything above zero'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ wagons: r.ints(n, n > 8 ? -10000 : -7, n > 8 ? 10000 : 6) }),
  worst: (n) => ({ wagons: range(0, n).map((i) => (i % 3 ? 4 : -7)) }),
  approaches: [{ code: { js: `
function bestAfterTurn(wagons) {
  let one = wagons[0], gap = one, two = one, best = one;  //@ begin
  for (let i = 1; i < wagons.length; i++) {
    two = Math.max(two, gap, 0) + wagons[i];              //@ second
    one = Math.max(one, 0) + wagons[i];                   //@ first
    gap = Math.max(gap, one);                             //@ first
    if (two > best) best = two;                           //@ best
  }
  return best;                                            //@ end
}
` } }],
}
