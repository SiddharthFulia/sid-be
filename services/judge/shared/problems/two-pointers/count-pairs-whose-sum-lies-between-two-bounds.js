// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['sorting', 'binary-search'],
  call: {
    name: 'winningPairs',
    takes: {
      cards: { type: 'int[]', label: 'Points on the cards', min: -1000000000, max: 1000000000, least: 2, upTo: 200000, most: 7 },
      low: { type: 'int', label: 'Smallest sum that wins', min: -2000000000, max: 2000000000 },
      high: { type: 'int', label: 'Largest sum that wins', min: -2000000000, max: 2000000000 },
    },
    gives: 'long',
    valid: ({ low, high }) => (low > high ? 'The smallest sum that wins must not lie above the largest one.' : undefined),
  },
  examples: [
    { in: { cards: [5, 11, -1, 2, 9, -4], low: 4, high: 8 }, out: 5, why: '5 wins with 2 and with -1, which makes 7 and 4. The 11 wins with -4, that is 7. The 9 wins with -1 and with -4, that is 8 and 5.' },
    { in: { cards: [7, 0, 7, 0, 7], low: 7, high: 7 }, out: 6, why: 'Only a 7 and a 0 make exactly 7. Each of the three sevens goes with each of the two zeros.' },
    { in: { cards: [-3, -8, 4], low: -11, high: -4 }, out: 2, why: '-3 and -8 make -11, -8 and 4 make -4. Both sums are bounds and win. -3 and 4 make 1, which is too much.' },
  ],
  hidden: [
    { name: 'Two cards', in: { cards: [4, -9], low: -5, high: -5 }, breaks: 'Comparing with `<` in place of `<=`. Both bounds are -5 and so is the only sum, so this pair wins.', catches: ['Leaves out the bounds', 'Takes away the sums equal to low'] },
    { name: 'One card that would fit itself', in: { cards: [20, 5], low: 10, high: 12 }, breaks: 'Pairing a card with itself. 5 + 5 would win, but there is only one card with 5 points.', catches: ['Begins the search at the card itself'] },
    { name: 'The same card five times', in: { cards: [2, 2, 2, 2, 2], low: 0, high: 4 }, breaks: 'Counting different numbers in place of cards. Five cards with 2 points make 10 pairs.', catches: ['Counts the same points only once'] },
    { name: 'Sums on both sides of the bounds', in: { cards: [8, 1, 3], low: 5, high: 8 }, breaks: 'Checking only one of the two bounds. The sums are 4, 9 and 11: each of them keeps one bound and breaks the other.' },
    { name: 'The outer two fit, the inner ones do not', in: { cards: [0, 1, 2, 9], low: 6, high: 9 }, breaks: 'Counting everything between the pointers when the outer pair wins. 0 + 9 does, but 0 + 1 and 0 + 2 lie below 6.', catches: ['Counts for both bounds in one walk'] },
    { name: 'The largest cards and the whole range', in: { cards: [-1000000000, 1000000000, 1000000000, 0], low: -2000000000, high: 2000000000 }, breaks: 'Working out `high - card` in 32 bits. For -1,000,000,000 that is 3,000,000,000 and turns negative there.', catches: ['Works out the partner in 32 bits'] },
    { name: 'Bounds far away from the cards', in: { cards: [600000000, -700000000, 5], low: -1900000000, high: 1900000000 }, breaks: 'Working out `low - card` in 32 bits. For 600,000,000 that is -2,500,000,000, which comes out as a large number above 0.', catches: ['Works out the partner in 32 bits'] },
    { name: 'Nothing but the largest sum', in: { cards: [1000000000, 999999999, 1000000000], low: 2000000000, high: 2000000000 }, breaks: 'Comparing without the bound itself. Only the two largest cards reach 2,000,000,000.', catches: ['Leaves out the bounds', 'Takes away the sums equal to low'] },
    { name: 'Nothing but the smallest sum', in: { cards: [-1000000000, -999999999, -1000000000], low: -2000000000, high: -2000000000 }, breaks: 'Taking away everything up to `low` in place of everything below it. Here that leaves no pair at all.', catches: ['Takes away the sums equal to low'] },
    { name: 'Largest size, all the same', size: 200000, make: (r, n) => ({ cards: Array(n).fill(7), low: 14, high: 14 }), want: ({ cards: { length: n } }) => n * (n - 1) / 2, breaks: 'A count in 32 bits. All 19,999,900,000 pairs make 14, and each of them wins.', catches: ['every-pair', 'Counts in 32 bits', 'Counts the same points only once'] },
    { name: 'Largest size, one partner each', size: 200000, make: (r, n) => ({ cards: range(0, n).map((i) => i - (n >> 1)), low: 0, high: 0 }), want: ({ cards: { length: n } }) => n - 1 - (n >> 1), breaks: 'Adding up every pair. That makes almost 20 billion sums to find the 99,999 that are 0.', catches: ['every-pair', 'Counts for both bounds in one walk'] },
    { name: 'Largest size, every pair wins', size: 200000, make: (r, n) => ({ cards: range(0, n).map((i) => 1000000000 - 5000 * i), low: -2000000000, high: 2000000000 }), want: ({ cards: { length: n } }) => n * (n - 1) / 2, breaks: 'A count in 32 bits, and a partner that is worked out in 32 bits. The cards run from the largest down to almost the smallest.', catches: ['every-pair', 'Counts in 32 bits', 'Works out the partner in 32 bits'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Looking at each pair, and every shortcut that mixes up the two bounds. Large and small sums lie close together here.', catches: ['every-pair'] },
  ],
  random: (r, n = r.int(2, 7)) => {
    if (n > 7) return { cards: r.ints(n, -1000000000, 1000000000), low: r.int(-1000000000, 0), high: r.int(0, 1000000000) }
    const low = r.int(-12, 10)
    return { cards: r.ints(n, -9, 9), low, high: low + r.int(0, 8) }
  },
  worst: (n) => ({ cards: range(0, n), low: n >> 1, high: n }),
  approaches: [{ code: { js: `
function winningPairs(cards, low, high) {
  const ordered = [...cards].sort((a, b) => a - b);         //@ sort
  return upTo(ordered, high) - upTo(ordered, low - 1);      //@ end
}

function upTo(ordered, limit) {
  let left = 0, right = ordered.length - 1, count = 0;      //@ begin
  while (left < right) {
    if (ordered[left] + ordered[right] <= limit) {          //@ add
      count += right - left;                                //@ fits
      left++;                                               //@ fits
    } else {
      right--;                                              //@ tooMuch
    }
  }
  return count;
}
` } }],
}
