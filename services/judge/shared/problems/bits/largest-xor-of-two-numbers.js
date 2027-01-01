// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['advanced-strings', 'search-trees'],
  call: {
    name: 'mostPoints',
    takes: { cards: { type: 'int[]', label: 'Cards in your hand', min: 0, max: 1000000000, least: 2, upTo: 50000, most: 6 } },
    gives: 'int',
  },
  examples: [
    { in: { cards: [9, 14, 3, 20, 6] }, out: 29, why: '9 is 8 + 1 and 20 is 16 + 4. They share no stripe, so all of them count: 16 + 8 + 4 + 1.' },
    { in: { cards: [17, 15, 16] }, out: 31, why: '16 and 15 have all five stripes between them. The highest card, 17, shares the 1 with 15 and makes only 30.' },
    { in: { cards: [6, 6] }, out: 0, why: 'Two equal cards share every stripe, and nothing is left to count.' },
  ],
  cases: [
    { name: 'A card without stripes', in: { cards: [0, 5, 2] } },
    { name: 'All cards the same', in: { cards: [12, 12, 12, 12] } },
    { name: 'Neighbours that share nothing', in: { cards: [8, 7, 12] } },
    { name: 'The highest card is not needed', in: { cards: [33, 31, 32, 2] } },
    { name: 'One stripe on each card', in: { cards: [1, 2, 4, 8, 16] } },
    { name: 'The best pair is in the middle', in: { cards: [40, 41, 23, 44, 47] } },
    { name: 'Equal at the start, different at the end', in: { cards: [1000, 1001, 1003, 1006] } },
    { name: 'The largest numbers', in: { cards: [1000000000, 999999999, 536870911, 0] } },
  ],
  large: [1000, 50000],
  random: (r, n) => ({ cards: r.ints(n ?? r.int(2, 6), 0, n ? 1000000000 : 63) }),
  worst: (n) => ({ cards: range(0, n).map((i) => (i * 19993) % 1000000000) }),
  approaches: [{ code: { js: `
function mostPoints(cards) {
  let best = 0;                               //@ begin
  for (let place = 29; place >= 0; place--) {
    const starts = new Set();
    for (const card of cards) {
      starts.add(card >> place);              //@ starts
    }
    const goal = 2 * best + 1;
    best = 2 * best;                          //@ zero
    for (const start of starts) {
      if (starts.has(start ^ goal)) {
        best = goal;                          //@ one
        break;
      }
    }
  }
  return best;                                //@ done
}
` } }],
}
