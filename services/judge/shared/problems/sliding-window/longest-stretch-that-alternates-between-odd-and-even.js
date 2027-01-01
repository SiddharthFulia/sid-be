// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['arrays'],
  call: {
    name: 'longestTurns',
    takes: { floors: { type: 'int[]', label: 'Floors in order', min: -10000, max: 10000, least: 1, upTo: 200000, most: 10 } },
    gives: 'int',
  },
  examples: [
    { in: { floors: [3, 8, 5, 5, -2, 7, 4, -1, 6] }, out: 6, why: 'From the second 5 to the end, 5, -2, 7, 4, -1, 6, each floor is of the other kind than the one before. The two 5s side by side cut off what is in front.' },
    { in: { floors: [2, 4, 6] }, out: 1, why: 'All floors are even, so no two neighbours take turns. One floor alone counts as 1.' },
    { in: { floors: [1, 0, 9, 9, 4] }, out: 3, why: '1, 0, 9 has three floors. Behind the second 9 only the 4 fits, that makes two.' },
  ],
  hidden: [
    { name: 'A single floor', in: { floors: [7] }, breaks: 'Counting changes instead of floors. There is no change, but the stretch has one floor.', catches: ['Notes a stretch only when it breaks'] },
    { name: 'All odd', in: { floors: [5, 1, 9, 3] }, breaks: 'Going on from the floor in front of a break. Each floor here is a stretch of its own.', catches: ['Keeps the floor before the break'] },
    { name: 'Cellars', in: { floors: [-3, 2, -5, 4] }, breaks: 'Testing for odd with “the rest is 1”. For -3 the rest is -1 in many languages.', catches: ['Takes only a rest of 1 for odd'] },
    { name: 'Zero is a floor too', in: { floors: [0, 1, 0, -1, 0] }, breaks: 'Treating 0 as neither odd nor even, or as a sign that nothing is there.', catches: ['Takes only a rest of 1 for odd', 'Waits for an odd floor to begin'] },
    { name: 'The longest stretch begins even', in: { floors: [3, 3, 6, 1, 8, 8, 5] }, breaks: 'Asking how long it goes on, and losing what comes before the break: 3, 6, 1, 8 are four floors.', catches: ['Begins at 0 behind a break', 'Leaves out floors that do not fit'] },
    { name: 'An even start', in: { floors: [2, 7, 4, 4] }, breaks: 'Waiting for an odd floor before counting. 2, 7, 4 begins with an even one.', catches: ['Waits for an odd floor to begin'] },
    { name: 'Two pairs in the way', in: { floors: [1, 2, 2, 3, 3, 4] }, breaks: 'Skipping floors that do not fit. The robot has to keep the order, so 1, 2, 3, 4 is no stretch.', catches: ['Leaves out floors that do not fit'] },
    { name: 'Highest floor and deepest cellar', in: { floors: [10000, -9999, -10000, 9999, 9999] }, breaks: 'Looking at the sign as well. 10000 and -9999 take turns, and so do the next two.', catches: ['Takes only a rest of 1 for odd'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Small slips at the breaks. There are about 100,000 of them.', catches: ['Begins at 0 behind a break', 'Leaves out floors that do not fit'] },
    { name: 'Largest size, no break at all', size: 200000, make: 'worst', want: ({ floors }) => floors.length, breaks: 'Starting again at every floor, and noting a stretch only when it breaks. This one never does.', catches: ['from-every-floor', 'Notes a stretch only when it breaks'] },
    { name: 'Largest size, nothing but breaks', size: 200000, make: (r, n) => ({ floors: Array.from({ length: n }, () => 2 * r.int(-5000, 5000)) }), want: () => 1, breaks: 'Counting floors of the wrong kind together. All are even, so the longest stretch is 1.', catches: ['Keeps the floor before the break'] },
  ],
  random: (r, n = r.int(1, 9)) => {
    if (n > 10) return { floors: r.ints(n, -10000, 10000) }
    const floors = [r.int(-9, 9)]
    while (floors.length < n) floors.push(r.chance(0.7) ? 2 * r.int(-4, 3) + (floors.at(-1) % 2 ? 0 : 1) : r.int(-9, 9))
    return { floors }
  },
  worst: (n) => ({ floors: Array.from({ length: n }, (_, i) => (i % 2 ? -(i % 9973) - (i % 9973 % 2 ? 0 : 1) : (i % 5000) * 2)) }),
  approaches: [{ code: { js: `
function longestTurns(floors) {
  let left = 0, best = 1;                            //@ begin
  for (let i = 1; i < floors.length; i++) {
    const same = (floors[i] - floors[i - 1]) % 2 === 0;  //@ look
    if (same) left = i;                              //@ wall
    if (i - left + 1 > best) best = i - left + 1;    //@ best
  }
  return best;                                       //@ end
}
` } }],
}
