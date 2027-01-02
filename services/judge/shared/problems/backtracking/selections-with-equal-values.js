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
  hidden: [
    { name: 'No card at all', in: { cards: [] }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'A single card', in: { cards: [8] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Equal cards far apart', in: { cards: [3, 1, 2, 3] }, breaks: 'Code that skips equal neighbours without sorting first.', catches: ['Lists a hand once for each way to pick it up', 'Skips equal neighbours without sorting first', 'Never takes the same number twice', 'Uses a set, but the hands are in no order'] },
    { name: 'One pair and two single cards', in: { cards: [6, 6, 1, 99] }, breaks: 'Code that lists a hand once for each way to pick it up.', catches: ['Lists a hand once for each way to pick it up', 'Never takes the same number twice'] },
    { name: 'Three alike and one other', in: { cards: [5, 7, 5, 5] }, breaks: 'Code that uses a set, but the hands are in no order.', catches: ['Lists a hand once for each way to pick it up', 'Skips equal neighbours without sorting first', 'Never takes the same number twice', 'Uses a set, but the hands are in no order'] },
    { name: 'Three each of four numbers', in: { cards: [1, 2, 3, 4, 1, 2, 3, 4, 1, 2, 3, 4] }, breaks: 'Code that never takes the same number twice.', catches: ['Lists a hand once for each way to pick it up', 'Skips equal neighbours without sorting first', 'Never takes the same number twice', 'Uses a set, but the hands are in no order'] },
    { name: 'Twelve times the same', in: { cards: Array(12).fill(11) }, breaks: 'Code that lists a hand once for each way to pick it up, or that never takes the same number twice.', catches: ['Lists a hand once for each way to pick it up', 'Never takes the same number twice'] },
    { name: 'Twelve different cards', in: { cards: [12, 3, 7, 1, 10, 5, 9, 2, 11, 6, 8, 4] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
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
