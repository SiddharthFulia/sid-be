// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const candlesOf = (n) => `${n} ${n === 1 ? 'candle' : 'candles'}`
export default {
  level: 'easy',
  sections: ['sorting'],
  call: {
    name: 'mostEvenChoice',
    takes: {
      lengths: { type: 'int[]', label: 'Lengths of the candles', min: 1, max: 100000, least: 1, upTo: 200000, most: 10 },
      k: { type: 'int', label: 'Candles you need k', min: 1, max: 200000, most: 10 },
    },
    gives: 'int',
    valid: ({ lengths, k }) => (k > lengths.length ? `Candles you need k: the box holds only ${candlesOf(lengths.length)}, so k can be ${lengths.length} at most.` : undefined),
  },
  examples: [
    { in: { lengths: [60, 24, 83, 55, 90, 37, 64], k: 3 }, out: 9, why: 'Take 55, 60 and 64. From the shortest to the longest it is 9. In the box they lie far apart, but that does not matter.' },
    { in: { lengths: [18, 7, 18, 40, 18], k: 3 }, out: 0, why: 'Three candles have the same length.' },
    { in: { lengths: [71, 12, 45], k: 3 }, out: 59, why: 'All three are needed, so there is nothing to choose: 71 − 12.' },
  ],
  hidden: [
    { name: 'One candle', in: { lengths: [500], k: 1 }, breaks: 'A loop that waits for a next candle. There is one choice, and a single candle has the difference 0.', catches: ['Stops before the last choice'] },
    { name: 'One of several', in: { lengths: [30, 90, 52], k: 1 }, breaks: 'Comparing neighbours although only one candle is taken. The shortest is the longest as well.', catches: ['Looks one candle too far'] },
    { name: 'All of them', in: { lengths: [40, 12, 77, 30], k: 4 }, breaks: 'A loop that never runs when k is the number of candles. There is one choice, from 12 to 77.', catches: ['Stops before the last choice'] },
    { name: 'The two closest ones mislead', in: { lengths: [53, 11, 30, 56, 10, 50], k: 3 }, breaks: 'Beginning with the two closest candles, 10 and 11. Their third one is 30, while 50, 53 and 56 are only 6 apart.', catches: ['Begins with the two closest', 'Takes the k shortest'] },
    { name: 'A close pair between two gaps', in: { lengths: [82, 40, 74, 60, 41, 78, 30, 70], k: 4 }, breaks: 'Growing a group around 40 and 41. That ends at a difference of 30, while the four longest are only 12 apart.', catches: ['Begins with the two closest'] },
    { name: 'The same length several times', in: { lengths: [50, 20, 51, 20, 20], k: 3 }, breaks: 'Throwing equal lengths away. Three candles of length 20 are three candles.', catches: ['Counts equal lengths once'] },
    { name: 'One, two and three digits', in: { lengths: [9, 100, 10, 95, 11], k: 3 }, breaks: 'Sorting the numbers as text. Then 10 and 100 stand side by side, and 9 comes after 11 and 95.', catches: ['Sorts the numbers as text'] },
    { name: 'The three longest', in: { lengths: [88, 20, 1, 86, 45, 87], k: 3 }, breaks: 'A loop that ends one step too early. The three longest are the last choice in the sorted row.', catches: ['Stops before the last choice', 'Takes the k shortest'] },
    { name: 'Shortest and longest there is', in: { lengths: [100000, 1], k: 2 }, breaks: 'A starting value for the best difference that is too small. Here it is 99,999.', catches: ['Stops before the last choice'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Looking through the whole box again for each candle as the shortest one.', catches: ['from-each-shortest', 'Takes neighbours in the box', 'Counts equal lengths once'] },
    { name: 'Largest size, longest first', size: 200000, make: (r, n, top = n >> 1) => ({ lengths: range(0, 2 * top).map((i) => top - (i >> 1)), k: (n >> 2) * 2 }), want: ({ k }) => k / 2 - 1, breaks: 'Counting equal lengths once. Each length is there twice, so k candles need only half as many lengths.', catches: ['from-each-shortest', 'Counts equal lengths once'] },
    { name: 'Largest size, all equal', size: 200000, make: (r, n) => ({ lengths: Array(n).fill(100000), k: n }), want: () => 0, breaks: 'Looking for k different lengths. All candles are equally long, and all are needed.', catches: ['from-each-shortest', 'Counts equal lengths once'] },
  ],
  random: (r, n = r.int(1, 8)) => (n > 10 ? { lengths: r.ints(n, 1, 100000), k: Math.max(1, n >> 3) } : { lengths: r.ints(n, 1, r.pick([6, 30, 120, 120])), k: r.int(1, n) }),
  worst: (n) => ({ lengths: Array.from({ length: n }, (_, i) => ((i * 7919) % 99991) + 1), k: Math.max(1, n >> 1) }),
  approaches: [{ code: { js: `
function mostEvenChoice(lengths, k) {
  const row = [...lengths].sort((a, b) => a - b);    //@ sort
  let best = Infinity;                               //@ sort
  for (let i = 0; i + k <= row.length; i++) {
    best = Math.min(best, row[i + k - 1] - row[i]);  //@ slide
  }
  return best;                                       //@ end
}
` } }],
}
