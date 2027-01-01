// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'differentHands',
    takes: { cards: { type: 'int[]', label: 'Cards', min: 1, max: 99, least: 0, upTo: 12, most: 4 } },
    gives: 'int[][]',
  },
  examples: [
    { in: { cards: [2, 5, 2, 5] }, out: [[], [2], [2, 2], [5], [2, 5], [2, 2, 5], [5, 5], [2, 5, 5], [2, 2, 5, 5]], why: 'No, one or two cards with a 2, and with each of these no, one or two cards with a 5: 3 · 3 = 9 hands.' },
    { in: { cards: [4, 4, 4] }, out: [[], [4], [4, 4], [4, 4, 4]], why: 'All three look alike, so only their number counts: 0, 1, 2 or 3 cards.' },
    { in: { cards: [9, 1] }, out: [[], [9], [1], [9, 1]], why: 'Without equal cards every choice is a new hand: 2 · 2 = 4.' },
  ],
  cases: [
    { name: 'No card at all', in: { cards: [] } },
    { name: 'A single card', in: { cards: [8] } },
    { name: 'Equal cards far apart', in: { cards: [3, 1, 2, 3] } },
    { name: 'One pair and two single cards', in: { cards: [6, 6, 1, 99] } },
    { name: 'Three alike and one other', in: { cards: [5, 7, 5, 5] } },
    { name: 'Three each of four numbers', in: { cards: [1, 2, 3, 4, 1, 2, 3, 4, 1, 2, 3, 4] } },
    { name: 'Twelve times the same', in: { cards: Array(12).fill(11) } },
    { name: 'Twelve different cards', in: { cards: [12, 3, 7, 1, 10, 5, 9, 2, 11, 6, 8, 4] } },
  ],
  same: 'any order inside too',
  random: (r) => ({ cards: r.ints(r.int(0, 4), 1, r.pick([2, 3, 9])) }),
  approaches: [{ code: { js: `
function differentHands(cards) {
  const sorted = [...cards].sort((a, b) => a - b);   //@ sort
  const hands = [], hand = [];

  function choose(from) {
    hands.push([...hand]);                           //@ store
    for (let i = from; i < sorted.length; i++) {
      if (i > from && sorted[i] === sorted[i - 1]) continue;   //@ skip
      hand.push(sorted[i]);                          //@ take
      choose(i + 1);
      hand.pop();
    }
  }

  choose(0);
  return hands;                                      //@ end
}
` } }],
}
