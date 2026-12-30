// A table game for the tests: 21 matches, take one to three, who takes the last one wins.
export default {
  id: 'test-table',
  create: ({ options, first }) => ({ left: 21, on: first, cards: [7, 8], trouble: options.trouble }),
  turn: (s) => (s.left ? s.on : -1),
  move(s, seat, m) {
    if (m?.trip) { s.left = -5; throw new Error('stumbled'); }
    if (![1, 2, 3].includes(m?.take) || m.take > s.left) return 'Take one to three.';
    s.left -= m.take;
    s.on = 1 - seat;
    return null;
  },
  over: (s) => (s.left ? null : { places: [{ seat: 1 - s.on, place: 1, score: 1 }, { seat: s.on, place: 2, score: 0 }], note: 'The last match is taken.' }),
  view: (s, seat) => ({ left: s.left, card: seat < 0 ? null : s.cards[seat] }),
  flag: (s, seat) => ({ places: [{ seat: 1 - seat, place: 1, score: 0 }, { seat, place: 2, score: 0 }], note: 'The time is up.' }),
  bot(s) {
    if (s.trouble === 'wrong') return { take: 9 };
    if (s.trouble === 'endless') for (;;);
    return { take: s.left % 4 || 1 };
  },
};
