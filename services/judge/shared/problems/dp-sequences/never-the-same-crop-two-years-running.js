// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'bestHarvest',
    takes: { gains: { type: 'int[][]', label: 'Gain of each crop in each year', min: -10000, max: 10000, least: 1, upTo: 100000, most: 6 } },
    gives: 'int',
    valid: ({ gains }) => (gains.every((year) => year.length === 3) ? undefined : 'Each year needs three numbers, for rye, beans and clover.'),
  },
  examples: [
    { in: { gains: [[1, 9, 6], [3, 2, 3], [4, 9, -1], [1, 4, -2], [8, 3, 4]] }, out: 28, why: 'Beans, clover, rye, beans, rye: 9 + 3 + 4 + 4 + 8. In year 3 beans would bring 9 and not 4, but then year 4 has only rye with 1 or clover with a loss.' },
    { in: { gains: [[5, 1, 2], [6, 1, 2]] }, out: 8, why: 'Rye is best in both years, but it must not follow itself. Clover first and then rye: 2 + 6.' },
    { in: { gains: [[-4, -3, -9]] }, out: -3, why: 'One year, and every crop loses money. Something has to grow, so take the smallest loss.' },
  ],
  hidden: [
    { name: 'One year', in: { gains: [[2, 7, 5]] }, breaks: 'Code that compares with a year before. There is none, so the best single crop wins.' },
    { name: 'The best crop twice', in: { gains: [[5, 1, 1], [5, 1, 1]] }, breaks: 'Taking the best crop of each year. Rye twice would bring 10, but it must not follow itself.', catches: ['Forgets the rule'] },
    { name: 'A good year is coming', in: { gains: [[5, 6, 1], [1, 9, 1]] }, breaks: 'Choosing year by year. Beans look best now, by 1, and then they are missing next year, when they bring 9.', catches: ['Takes the best crop that is allowed'] },
    { name: 'Two crops in one year', in: { gains: [[1, 1, 1], [1, 5, 9]] }, breaks: 'Changing the totals one after the other. Clover then builds on the beans of the same year and finds 16 instead of 10.', catches: ['Writes over the totals too early'] },
    { name: 'The largest gain is in the way', in: { gains: [[8, 1, 1], [9, 7, 1], [8, 1, 1]] }, breaks: 'Filling in the largest gains first. The 9 in the middle blocks an 8 on both sides.', catches: ['Fills in the largest gains first'] },
    { name: 'There and back', in: { gains: [[5, 1, 1], [1, 5, 1], [5, 1, 1]] }, breaks: 'Going round through all three crops. Two that take turns are allowed as well.', catches: ['Goes round in a fixed order'] },
    { name: 'A loss between two good years', in: { gains: [[1, 9, 1], [-3, -2, -6], [1, 9, 1]] }, breaks: 'Leaving the field empty in the bad year. Something has to grow, and rye with a loss of 3 is the best that fits.', catches: ['Leaves the field empty in a bad year'] },
    { name: 'Losses only', in: { gains: [[-7, -4, -5], [-2, -3, -8]] }, breaks: 'A best value that starts at 0. Every plan ends below zero here, the best one at -6.', catches: ['Leaves the field empty in a bad year'] },
    { name: 'All crops alike', in: { gains: [[4, 4, 4], [4, 4, 4], [4, 4, 4], [4, 4, 4]] }, breaks: 'Code that needs a single best crop. Any change of crops brings 16.' },
    { name: 'Fourteen years', make: (r) => ({ gains: range(0, 14).map(() => r.ints(3, -10000, 10000)) }), breaks: 'Small mistakes that only show after many years, with gains and losses mixed.', catches: ['Takes the best crop that is allowed', 'Fills in the largest gains first', 'Writes over the totals too early'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Trying the plans one by one. Their number has more than 30,000 digits.', catches: ['every-plan'] },
    { name: 'Largest size, two crops take turns', size: 100000, make: (r, n) => ({ gains: range(0, n).map(() => [10000, 9999, -10000]) }), want: ({ gains }) => Math.ceil(gains.length / 2) * 10000 + (gains.length >> 1) * 9999, breaks: 'Going round through all three crops. Clover loses 10,000 each time, and rye and beans do well without it.', catches: ['every-plan', 'Goes round in a fixed order'] },
    { name: 'Largest loss of all', size: 100000, make: (r, n) => ({ gains: range(0, n).map(() => [-10000, -10000, -10000]) }), want: ({ gains }) => gains.length * -10000, breaks: 'A start value such as -999,999 for “not possible yet”. Here the true total goes down to -1,000,000,000.', catches: ['every-plan', 'Leaves the field empty in a bad year'] },
  ],
  random: (r, n = null) => ({ gains: range(0, n ?? r.int(1, 6)).map(() => (n ? r.ints(3, -10000, 10000) : r.ints(3, -3, 9))) }),
  worst: (n) => ({ gains: range(0, n).map((y) => [(y * 7919) % 10000, (y * 104729) % 10000, (y * 1299709) % 10000]) }),
  approaches: [{ code: { js: `
function bestHarvest(gains) {
  let [rye, beans, clover] = gains[0];                 //@ begin
  for (let year = 1; year < gains.length; year++) {
    const [r, b, c] = gains[year];
    const nextRye = r + Math.max(beans, clover);       //@ year
    const nextBeans = b + Math.max(rye, clover);       //@ year
    const nextClover = c + Math.max(rye, beans);       //@ year
    rye = nextRye;
    beans = nextBeans;
    clover = nextClover;
  }
  return Math.max(rye, beans, clover);                 //@ end
}
` } }],
}
