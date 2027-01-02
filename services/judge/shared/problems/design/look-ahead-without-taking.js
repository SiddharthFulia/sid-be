// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOST = 1000000000
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['stacks-and-queues'],
  call: {
    kind: 'class',
    name: 'Pile',
    takes: {
      cards: { type: 'int[]', label: 'Cards, from the top', min: 0, max: MOST, least: 0, upTo: 200000, most: 8 },
      joker: { type: 'int', label: 'Number of a joker', min: 0, max: MOST },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 0, least: 1, upTo: 200000, most: 9 },
    },
    does: { look: { takes: {}, gives: 'int' }, take: { takes: {}, gives: 'int' }, more: { takes: {}, gives: 'bool' } },
  },
  examples: [
    { in: { cards: [8, 5, 5, 3, 5], joker: 5, calls: [['look'], ['take'], ['look'], ['look'], ['more'], ['take'], ['more'], ['take']] }, out: [8, 8, 3, 3, true, 3, false, -1], why: 'Looking twice shows the 3 twice. The two jokers between 8 and 3 are never seen. After the 3 only a joker is left, so there is nothing more, and `take()` returns -1.' },
    { in: { cards: [6, 0, 6, 6, 12], joker: 6, calls: [['more'], ['take'], ['more'], ['look'], ['take'], ['look']] }, out: [true, 0, true, 12, 12, -1], why: 'The joker on top does not count. The card 0 is a card like any other.' },
  ],
  hidden: [
    { name: 'No card at all', in: { cards: [], joker: 1, calls: [['more'], ['look'], ['take'], ['more']] }, breaks: 'Reading the first card without asking whether there is one.' },
    { name: 'Nothing but jokers', in: { cards: [4, 4, 4], joker: 4, calls: [['more'], ['look'], ['take'], ['take']] }, breaks: 'Saying that there is more because three cards lie there. All of them are jokers.', catches: ['Counts jokers in more()', 'Passes over one joker only'] },
    { name: 'A single look', in: { cards: [17], joker: 2, calls: [['look']] }, breaks: 'Showing a card only after one was taken.' },
    { name: 'Looking three times', in: { cards: [31, 32, 33], joker: 30, calls: [['look'], ['look'], ['look'], ['take'], ['take'], ['take']] }, breaks: 'Using up a card with each look. The 31 is still the next one after three looks.', catches: ['A look takes the card', 'Gives the card behind the one it showed'] },
    { name: 'The card 0', in: { cards: [0, 9, 0], joker: 7, calls: [['look'], ['more'], ['take'], ['take'], ['more'], ['take'], ['more']] }, breaks: 'Taking the 0 in the hand for an empty hand. Two of the three cards here have this number.', catches: ['Takes 0 for no card'] },
    { name: 'The joker is 0', in: { cards: [0, 0, 5, 0, 1], joker: 0, calls: [['take'], ['look'], ['take'], ['more'], ['look']] }, breaks: 'Passing over cards only if they are larger than 0. This time the 0 is the joker.', catches: ['Passes over one joker only'] },
    { name: 'Jokers at the bottom', in: { cards: [0, 2, 2], joker: 2, calls: [['more'], ['take'], ['more'], ['take'], ['look']] }, breaks: 'Looking only at the number of cards that are left. Two are left after the 0, and none of them counts.', catches: ['Counts jokers in more()', 'Takes 0 for no card'] },
    { name: 'The same number twice', in: { cards: [21, 21, MOST, 21], joker: MOST, calls: [['look'], ['take'], ['take'], ['look'], ['take'], ['more']] }, breaks: 'Passing over a card because it equals the one before. All three cards with 21 count.', catches: ['Gives the card behind the one it showed'] },
    { name: 'Taking from the empty pile', in: { cards: [9, 8], joker: 1, calls: [['take'], ['take'], ['take'], ['look'], ['more'], ['take']] }, breaks: 'Keeping the last card in the hand when nothing comes after it.', catches: ['Keeps the last card'] },
    { name: 'Largest size, one card under jokers', size: 200000, make: 'worst', breaks: 'Searching from the top at each look. 199,999 jokers lie on the only card, and it is asked for 200,000 times.', catches: ['search-each-time'] },
    { name: 'Largest size, two long rows of jokers', size: 200000, make: (r, n) => { const half = n >> 1; return { cards: range(0, n).map((i) => (i === half || i === n - 1 ? MOST - i : 0)), joker: 0, calls: range(0, n).map((i) => [i === half ? 'take' : i % 2 ? 'more' : 'look']) } }, breaks: 'Searching at each `more()`. It has to pass over the jokers as well before it can answer.', catches: ['search-each-time'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Losing a card somewhere between looking and taking. With so many calls a single one is enough to change all later answers.', catches: ['A look takes the card', 'Gives the card behind the one it showed', 'Passes over one joker only'] },
  ],
  random(r, n = r.int(1, 8)) {
    const joker = r.int(0, 3), calls = ['look', 'take', 'take', 'more']
    return { cards: r.list(n, () => (r.chance(0.4) ? joker : r.int(0, n > 8 ? MOST : 9))), joker, calls: r.list(n, () => [r.pick(calls)]) }
  },
  worst: (n) => ({ cards: [...range(1, n).map(() => 1), 2], joker: 1, calls: range(0, n).map((i) => [i % 3 === 2 ? 'more' : 'look']) }),
  approaches: [{ code: { js: `
class Pile {
  constructor(cards, joker) {
    this.cards = cards;                          //@ begin
    this.joker = joker;                          //@ begin
    this.place = 0;                              //@ begin
    this.draw();
  }
  draw() {
    this.hand = -1;                              //@ draw
    while (this.place < this.cards.length && this.hand < 0) {
      const card = this.cards[this.place++];     //@ next
      if (card !== this.joker) this.hand = card;   //@ keep
    }
  }
  look() {
    return this.hand;                            //@ look
  }
  take() {
    const card = this.hand;                      //@ take
    this.draw();                                 //@ take
    return card;                                 //@ take
  }
  more() {
    return this.hand >= 0;                       //@ more
  }
}
` } }],
}
