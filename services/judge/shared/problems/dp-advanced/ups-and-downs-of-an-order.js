// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['arrays'],
  call: {
    name: 'longestSeries',
    takes: { cards: { type: 'int[]', label: 'Cards, as they are turned up', min: 1, max: 200000, least: 1, upTo: 200000, most: 8 } },
    gives: 'int',
    valid: ({ cards }) => (new Set(cards).size === cards.length && cards.every((c) => c <= cards.length) ? undefined : `With ${cards.length} cards each number from 1 to ${cards.length} has to come exactly once.`),
  },
  examples: [
    { in: { cards: [3, 5, 8, 6, 4, 2, 7, 1] }, out: 3, why: 'You say higher, higher, lower, lower, lower, higher, lower. Three times “lower” in a row is the most.' },
    { in: { cards: [2, 1, 3, 4, 5] }, out: 3, why: 'After one “lower” you say “higher” until the cards run out.' },
    { in: { cards: [4, 3, 2, 1] }, out: 3, why: 'Four cards, and three times “lower”.' },
    { in: { cards: [1] }, out: 0, why: 'There is nothing to compare the only card with.' },
  ],
  hidden: [
    { name: 'Two cards', in: { cards: [2, 1] }, breaks: 'Counting the cards. Two cards make one word.', catches: ['Counts the cards, not the words', 'Hears only “higher”'] },
    { name: 'Always the other word', in: { cards: [2, 5, 1, 6, 3, 7, 4] }, breaks: 'Adding up words that are not next to each other. Each word is a series of one here.', catches: ['Counts each word over the whole pack', 'Counts the cards, not the words'] },
    { name: 'The longest series comes last', in: { cards: [5, 6, 4, 3, 1, 2, 7, 8, 9] }, breaks: 'Comparing a series with the best one only when the word changes. The last series ends with the pack.', catches: ['Forgets the last series'] },
    { name: 'The longest series comes first', in: { cards: [9, 8, 6, 5, 3, 4, 1, 2, 7] }, breaks: 'Returning the last count instead of the largest one. And here the longest series is “lower”.', catches: ['Hears only “higher”', 'Counts the cards, not the words'] },
    { name: 'Two series, equally long', in: { cards: [4, 5, 6, 3, 2, 1] }, breaks: 'Two turning points in one. The 6 ends one series and begins the next, but each word belongs to one of them only.', catches: ['Starts a new series with 0', 'Counts the cards, not the words'] },
    { name: 'Two long series with a short break', in: { cards: [1, 2, 3, 5, 4, 6, 7, 8] }, breaks: 'Adding up all “higher” of the pack. The 4 interrupts them.', catches: ['Counts each word over the whole pack', 'Counts the cards, not the words'] },
    { name: 'Most cards, rising', size: 200000, make: (r, n) => ({ cards: range(1, n + 1) }), want: ({ cards }) => cards.length - 1, breaks: 'Looking on from every card until the word changes. Here it never does.', catches: ['from-every-card', 'Forgets the last series'] },
    { name: 'Most cards, falling after a rise', size: 200000, make: (r, n) => ({ cards: [...range(0, n >> 2).map((i) => n - (n >> 2) + 1 + i), ...range(0, n - (n >> 2)).map((i) => n - (n >> 2) - i)] }), want: ({ cards }) => cards.length - (cards.length >> 2), breaks: 'The same, downwards. The first falling word is said at the card right after the largest one.', catches: ['from-every-card', 'Hears only “higher”'] },
    { name: 'Most cards, well shuffled', size: 200000, make: 'random', breaks: 'Many short series, and a single one of them is the longest.', catches: ['Counts each word over the whole pack', 'Counts the cards, not the words'] },
  ],
  random: (r, n) => ({ cards: r.shuffle(range(1, (n || r.int(1, 8)) + 1)) }),
  worst: (n) => ({ cards: range(1, n + 1) }),
  approaches: [{ code: { js: `
function longestSeries(cards) {
  let best = 0, count = 0, last = null;        //@ begin
  for (let i = 1; i < cards.length; i++) {
    const higher = cards[i] > cards[i - 1];
    if (higher === last) {
      count++;                                 //@ same
    } else {
      count = 1;                               //@ new
    }
    last = higher;
    best = Math.max(best, count);              //@ best
  }
  return best;                                 //@ end
}
` } }],
}
