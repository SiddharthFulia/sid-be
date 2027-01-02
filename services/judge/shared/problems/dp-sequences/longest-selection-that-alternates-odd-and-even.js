// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['greedy'],
  call: {
    name: 'mostCards',
    takes: { cards: { type: 'int[]', label: 'Numbers on the cards', min: -1000000000, max: 1000000000, least: 1, upTo: 200000, most: 8 } },
    gives: 'int',
  },
  examples: [
    { in: { cards: [6, 3, -5, 8, 2, 7, 4, 4] }, out: 5, why: 'Pick 6, 3, 8, 7 and 4, for example. After the 3 you can’t take the −5, because both are odd, and only one of 8 and 2 can come next.' },
    { in: { cards: [-3, -7, 2, 9] }, out: 3, why: 'One of the two negative cards, then 2 and 9. Both −3 and −7 are odd.' },
    { in: { cards: [12, 4, 30] }, out: 1, why: 'All cards are even, so a second one is never allowed.' },
  ],
  hidden: [
    { name: 'A single card', in: { cards: [-8] }, breaks: 'Counting only the changes from one kind to the other. There is none here, but one card can be picked.' },
    { name: 'Nothing but zeros', in: { cards: [0, 0, 0] }, breaks: 'Testing with “not last card” whether one was picked. A 0 on the last card looks like none, and the next one is let in.', catches: ['Takes the card 0 for no card'] },
    { name: 'All odd', in: { cards: [7, 3, -5, 9] }, breaks: 'Taking a negative number for even. -5 is odd like the other three, so there is no turn at all.', catches: ['Takes only a rest of 1 for odd'] },
    { name: 'Negative and odd', in: { cards: [-1, 4, -3, 6] }, breaks: 'Testing with “the rest is 1”. For -1 and -3 the rest is -1 in most languages, and then every card looks even.', catches: ['Takes only a rest of 1 for odd'] },
    { name: 'Always two of a kind', in: { cards: [5, 9, 2, 6, 1, 3, 8, 4] }, breaks: 'Looking for neighbours that take turns. No three of them do here, but one card of each pair can be picked.', catches: ['Looks only at neighbours'] },
    { name: 'First all even, then all odd', in: { cards: [2, 4, 8, 3, 5, 7] }, breaks: 'Counting how many there are of each kind. Three even and three odd cards are no help when only one change is possible.', catches: ['Counts both kinds and forgets the order'] },
    { name: 'An even start', in: { cards: [4, 7, 2] }, breaks: 'Waiting for an odd card to begin with. All three can be picked when the 4 comes first.', catches: ['Waits for an odd card to begin'] },
    { name: 'Zeros', in: { cards: [0, 5, 0, 0, -5] }, breaks: 'Treating 0 as nothing. It is an even card like any other, so 0, 5, 0, −5 can be picked.', catches: ['Takes the card 0 for no card', 'Waits for an odd card to begin'] },
    { name: 'The largest numbers', in: { cards: [1000000000, -999999999, -1000000000, 999999999, 999999999] }, breaks: 'Looking at the sign or the size. Only odd or even counts, and here four cards take turns.', catches: ['Takes only a rest of 1 for odd'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Comparing with all cards before. That takes 20 billion steps, and about 100,000 changes are to be counted.', catches: ['against-all-before', 'Looks only at neighbours', 'Counts both kinds and forgets the order'] },
    { name: 'Largest size, always in turn', size: 200000, make: 'worst', want: ({ cards }) => cards.length, breaks: 'Slips at the two ends. Every single card can be picked here.', catches: ['against-all-before', 'Takes only a rest of 1 for odd'] },
    { name: 'Largest size, one change at the end', size: 200000, make: (r, n) => ({ cards: [...Array.from({ length: n - 1 }, (_, i) => (i % 9 ? 2 * r.int(-500000000, 500000000) : 0)), 7] }), want: () => 2, breaks: 'Stopping one card too early. Only the very last card is odd.', catches: ['against-all-before', 'Takes the card 0 for no card', 'Waits for an odd card to begin'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ cards: r.ints(n, n > 8 ? -1000000000 : -9, n > 8 ? 1000000000 : 9) }),
  worst: (n) => ({ cards: range(0, n).map((i) => i - (n >> 1)) }),
  approaches: [{ code: { js: `
function mostCards(cards) {
  let count = 1;                                       //@ begin
  for (let i = 1; i < cards.length; i++) {
    if ((cards[i] & 1) !== (cards[i - 1] & 1)) {       //@ look
      count++;                                         //@ cut
    }
  }
  return count;                                        //@ end
}
` } }],
}
