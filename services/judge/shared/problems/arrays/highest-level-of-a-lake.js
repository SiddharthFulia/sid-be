// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'highestLevel',
    takes: { changes: { type: 'int[]', label: 'Rise or fall of each day', min: -10000, max: 10000, least: 1, upTo: 200000, most: 8 } },
    gives: 'int',
  },
  examples: [
    { in: { changes: [4, -2, 5, -9, 3, 1] }, out: 7, why: 'The levels are 0, 4, 2, 7, −2, 1 and 2. After the third change the water stands at 7, and it never comes that high again.' },
    { in: { changes: [-3, 1, -2, 4] }, out: 0, why: 'The levels are 0, −3, −2, −4 and 0. In the end the water is back at the mark, but it was never above it.' },
    { in: { changes: [2, 0, 3, 1] }, out: 6, why: 'The water never falls, so the last level is the highest: 2 + 0 + 3 + 1.' },
  ],
  hidden: [
    { name: 'One day, rising', in: { changes: [7] }, breaks: 'Comparing the level only before each change. The level after the last one is then never looked at.', catches: ['Looks before each change and never at the end'] },
    { name: 'One day, falling', in: { changes: [-4] }, breaks: 'Beginning with the level after the first change. The water stood at 0 before, and that was higher.', catches: ['Forgets the day at the mark'] },
    { name: 'A long dry summer', in: { changes: [-3, -1, -6, -2] }, breaks: 'The same mistake over several days. Every level after the mark lies below 0.', catches: ['Forgets the day at the mark'] },
    { name: 'The last day decides', in: { changes: [5, -2, 1, 3] }, breaks: 'Stopping one day too early. The water is at its highest after the very last change.', catches: ['Looks before each change and never at the end'] },
    { name: 'The flood is long over', in: { changes: [6, 3, -8, 2, 1] }, breaks: 'Returning the level of the last day. The water stood higher than that on the way.', catches: ['Returns the last level'] },
    { name: 'Many small rises', in: { changes: [-9, 8, 1, 1, 1, 1] }, breaks: 'Returning the largest single rise. These 8 centimetres begin far below the mark.', catches: ['Returns the largest rise'] },
    { name: 'Below the mark for a while', in: { changes: [2, -6, 5, -4, 6] }, breaks: 'Setting the level back to 0 when it falls below the mark. That is right for the best stretch of a list, not here.', catches: ['Begins again at 0 below the mark'] },
    { name: 'Largest size, rising every day', size: 200000, make: (r, n) => ({ changes: Array(n).fill(10000) }), want: ({ changes }) => changes.length * 10000, breaks: 'Adding up from the first day for every level. 20 billion additions take far too long.', catches: ['from-the-first-day'] },
    { name: 'Largest size, falling every day', size: 200000, make: (r, n) => ({ changes: Array(n).fill(-10000) }), want: () => 0, breaks: 'A highest level that starts at the smallest number of the language, with the 0 of the mark left out.', catches: ['Forgets the day at the mark', 'from-the-first-day'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Whatever goes wrong only after many ups and downs, and adding up from the first day again.', catches: ['Begins again at 0 below the mark', 'from-the-first-day'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ changes: r.ints(n, n > 8 ? -10000 : -6, n > 8 ? 10000 : 6) }),
  worst: (n) => ({ changes: Array.from({ length: n }, (_, i) => (i % 2 ? -3 : 5)) }),
  approaches: [{ code: { js: `
function highestLevel(changes) {
  let level = 0, best = 0;           //@ begin
  for (const change of changes) {
    level += change;                 //@ step
    if (level > best) best = level;  //@ step best
  }
  return best;                       //@ end
}
` } }],
}
