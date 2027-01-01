// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const lampsOf = (n) => `${n} ${n === 1 ? 'lamp' : 'lamps'}`
export default {
  level: 'easy',
  call: {
    name: 'fewestRepairs',
    takes: {
      lamps: { type: 'string', label: 'Lamps, o or x', letters: 'ox', lettersSay: 'only the letters o and x', least: 1, upTo: 200000, most: 12 },
      k: { type: 'int', label: 'Lamps in the stretch k', min: 1, max: 200000, most: 12 },
    },
    gives: 'int',
    valid: ({ lamps, k }) => (k > lamps.length ? `Lamps in the stretch k: the road has only ${lampsOf(lamps.length)}, so k can be ${lamps.length} at most.` : undefined),
  },
  examples: [
    { in: { lamps: 'xoxxooxoo', k: 5 }, out: 1, why: 'Counted from 0, the lamps 4 to 8 are ooxoo. Mend the broken one in the middle, and five lit lamps stand side by side.' },
    { in: { lamps: 'xooo', k: 4 }, out: 1, why: 'All four lamps are needed, and only the first one is broken.' },
    { in: { lamps: 'xxooooxo', k: 4 }, out: 0, why: 'Four lit lamps stand side by side already.' },
  ],
  hidden: [
    { name: 'One broken lamp', in: { lamps: 'x', k: 1 }, breaks: 'Beginning the search for the smallest number at 0. Nothing is smaller than that, so it stays 0.', catches: ['Begins the smallest number at 0'] },
    { name: 'Nothing is lit', in: { lamps: 'xxxxx', k: 3 }, breaks: 'Code that looks for lit lamps to build on. There are none, so all three have to be mended.', catches: ['Begins the smallest number at 0', 'Begins the stretch only at a lit lamp'] },
    { name: 'Two short runs beat a long one', in: { lamps: 'oooxxxooxoo', k: 5 }, breaks: 'Going on from the longest lit run. The three on the left need two more, the two pairs on the right only one.', catches: ['Builds on the longest lit run'] },
    { name: 'Lit lamps at both ends', in: { lamps: 'oxxxxo', k: 2 }, breaks: 'Counting how many lit lamps there are in all. Two are enough for the market, but they stand far apart.', catches: ['Uses lit lamps from anywhere'] },
    { name: 'The best one begins with a broken lamp', in: { lamps: 'xxooxo', k: 5 }, breaks: 'Trying only stretches that begin at a lit lamp. From there the row is too short here.', catches: ['Begins the stretch only at a lit lamp'] },
    { name: 'The first place is the best', in: { lamps: 'ooxxx', k: 2 }, breaks: 'Comparing only after the stretch has moved once. It was right where it began.', catches: ['Forgets the first place'] },
    { name: 'The last place is the best', in: { lamps: 'xxxoo', k: 2 }, breaks: 'A loop that ends one place too early.', catches: ['Stops before the last place'] },
    { name: 'The whole road', in: { lamps: 'oxox', k: 4 }, breaks: 'A loop that does not run at all when there is only one place for the market.', catches: ['Stops before the last place', 'Forgets the first place'] },
    { name: 'Largest size, twenty in a row', size: 200000, make: (r, n) => ({ lamps: Array.from({ length: n }, () => (r.chance(0.3) ? 'o' : 'x')).join(''), k: Math.min(20, n) }), breaks: 'Any shortcut over lit runs. With lamps broken by chance the best place mixes several short runs.', catches: ['Builds on the longest lit run', 'Uses lit lamps from anywhere'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Counting 100,000 lamps again for each of the 100,001 places.', catches: ['count-each-place', 'Builds on the longest lit run'] },
    { name: 'Largest size, one broken lamp in the way', size: 200000, make: (r, n, part = n >> 2) => ({ lamps: `${'x'.repeat(part)}${'o'.repeat(part - 1)}x${'o'.repeat(part)}${'x'.repeat(part)}`, k: 2 * part }), want: () => 1, breaks: 'Taking the longest lit run and mending on from there. That costs 50,000 lamps, and one is enough.', catches: ['count-each-place', 'Builds on the longest lit run'] },
    { name: 'Largest size, nothing lit', size: 200000, make: (r, n) => ({ lamps: 'x'.repeat(n), k: n }), want: ({ k }) => k, breaks: 'A smallest number that begins at 0 or at some fixed limit. All 200,000 lamps have to be mended.', catches: ['Begins the smallest number at 0'] },
  ],
  random: (r, n = r.int(1, 10)) => ({ lamps: r.word(n, r.pick(['ox', 'oxx', 'oox'])), k: n > 12 ? n >> 1 : r.int(1, n) }),
  worst: (n) => ({ lamps: Array.from({ length: n }, (_, i) => ((i * i) % 7 < 3 ? 'o' : 'x')).join(''), k: Math.max(1, n >> 1) }),
  approaches: [{ code: { js: `
function fewestRepairs(lamps, k) {
  let broken = 0, fewest = k;                        //@ begin
  for (let i = 0; i < lamps.length; i++) {
    if (lamps[i] === 'x') broken++;                  //@ join plus
    if (i >= k && lamps[i - k] === 'x') broken--;    //@ leave minus
    if (i >= k - 1 && broken < fewest) fewest = broken;  //@ best
  }
  return fewest;                                     //@ end
}
` } }],
}
