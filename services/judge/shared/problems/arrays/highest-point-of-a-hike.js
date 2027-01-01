// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'highestPoint',
    takes: { gains: { type: 'int[]', label: 'Up or down in each part', min: -10000, max: 10000, least: 1, upTo: 200000, most: 8 } },
    gives: 'int',
  },
  examples: [
    { in: { gains: [3, -1, 4, -7, 2, 3] }, out: 6, why: 'The heights are 0, 3, 2, 6, −1, 1 and 4. The third part ends at 6, and nothing later gets there again.' },
    { in: { gains: [-2, -3, 4] }, out: 0, why: 'The heights are 0, −2, −5 and −1. The walk never climbs back to where it began, so the start is the highest point.' },
    { in: { gains: [2, 2, 1] }, out: 5, why: 'It only goes up, so the last point is the highest: 2 + 2 + 1.' },
  ],
  hidden: [
    { name: 'One part up', in: { gains: [7] }, breaks: 'Code that only looks at the height before each part and never at the last one.', catches: ['Looks before each part and never at the end'] },
    { name: 'One part down', in: { gains: [-4] }, breaks: 'Code that begins with the height after the first part. The start at 0 is a point of the walk as well.', catches: ['Forgets that the start counts'] },
    { name: 'Down all the way', in: { gains: [-3, -1, -6, -2] }, breaks: 'The same mistake on a longer walk: every height after the start is below 0.', catches: ['Forgets that the start counts'] },
    { name: 'The last step decides', in: { gains: [5, -2, 1, 3] }, breaks: 'Stopping one part too early. The highest point is the very last one.', catches: ['Looks before each part and never at the end'] },
    { name: 'The top is long over', in: { gains: [6, 3, -8, 2, 1] }, breaks: 'Returning the height at the end of the walk instead of the greatest one on the way.', catches: ['Returns the height at the end'] },
    { name: 'Many small steps beat a large one', in: { gains: [-9, 8, 1, 1, 1, 1] }, breaks: 'Returning the largest single part. The climb of 8 begins far below the start.', catches: ['Returns the largest part'] },
    { name: 'A dip below the start', in: { gains: [2, -6, 5, -4, 6] }, breaks: 'Setting the height back to 0 whenever it falls below the start, as for the best stretch of a list.', catches: ['Begins again at 0 after a dip'] },
    { name: 'Largest size, up all the way', size: 200000, make: (r, n) => ({ gains: Array(n).fill(10000) }), want: ({ gains }) => gains.length * 10000, breaks: 'Adding up from the start for every point: 20 billion additions are far too many.', catches: ['from-the-start'] },
    { name: 'Largest size, down all the way', size: 200000, make: (r, n) => ({ gains: Array(n).fill(-10000) }), want: () => 0, breaks: 'A start value such as the smallest number of a language, when the 0 at the start is forgotten.', catches: ['Forgets that the start counts', 'from-the-start'] },
    { name: 'Largest size, up and down', size: 200000, make: 'random', breaks: 'Every mistake that only shows on a long walk, and adding up from the start again and again.', catches: ['Begins again at 0 after a dip', 'from-the-start'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ gains: r.ints(n, n > 8 ? -10000 : -6, n > 8 ? 10000 : 6) }),
  worst: (n) => ({ gains: Array.from({ length: n }, (_, i) => (i % 2 ? -3 : 5)) }),
  approaches: [{ code: { js: `
function highestPoint(gains) {
  let height = 0, best = 0;            //@ begin
  for (const gain of gains) {
    height += gain;                    //@ step
    if (height > best) best = height;  //@ step best
  }
  return best;                         //@ end
}
` } }],
}
