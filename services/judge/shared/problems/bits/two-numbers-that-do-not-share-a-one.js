// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (n) => Array.from({ length: n }, (_, i) => i)
export default {
  level: 'hard',
  sections: ['hashing', 'dp-advanced'],
  call: {
    name: 'darkPartners',
    takes: { cards: { type: 'int[]', label: 'Holes of each card', min: 0, max: 262143, least: 1, upTo: 200000, most: 6 } },
    gives: 'int[]',
  },
  same: (got, want, { cards }) => Array.isArray(got) && got.length === cards.length && got.every((j, i) => (want[i] < 0 ? j === -1 : Number.isInteger(j) && j >= 0 && j < cards.length && j !== i && (cards[i] & cards[j]) === 0)),
  examples: [
    { in: { cards: [6, 1, 5, 4] }, out: [1, 0, -1, 1], why: 'In base two the cards are 110, 001, 101 and 100. Card 1 covers the holes of card 0 and those of card 3. For card 2 the other one may have a hole at place 1 only, and there is no such card. For card 1 the answer 3 is right as well.' },
    { in: { cards: [0, 7, 0] }, out: [2, 0, 0], why: 'A card without holes covers everything. But it has to be another card, so the first one cannot name itself.' },
    { in: { cards: [9, 9, 12] }, out: [-1, -1, -1], why: 'All three have a hole at place 3, so light comes through any two of them.' },
  ],
  hidden: [
    { name: 'One card without holes', in: { cards: [0] }, breaks: 'Laying a card on itself. It would let no light through, but the partner has to be another card.', catches: ['Takes the card itself'] },
    { name: 'Only one without holes', in: { cards: [0, 12, 10] }, breaks: 'The same mistake with more cards. The first one may name card 1 or card 2, but not itself.', catches: ['Takes the card itself'] },
    { name: 'The first card is the only partner', in: { cards: [4, 3, 1] }, breaks: 'Using 0 to say that an entry of the table is empty. 0 is also the first card of the list, and it is the partner of both others.', catches: ['Takes card 0 for an empty entry'] },
    { name: 'Far fewer holes than there is room', in: { cards: [16, 15, 1] }, breaks: 'Asking for the exact opposite. For card 2 the partner 16 has three closed places more than it would need.', catches: ['Looks only for the exact opposite', 'Allows one closed place more at most'] },
    { name: 'Equal cards', in: { cards: [5, 5, 5, 5] }, breaks: 'A partner that is a copy of the card itself. Two equal cards with holes let light through at every hole.' },
    { name: 'Two cards', in: { cards: [3, 4] }, breaks: 'Returning the number of the partner. Asked for is its place in the list, and with two cards there are only the places 0 and 1.', catches: ['Writes the number of the card, not its place'] },
    { name: 'Nearly everything punched', in: { cards: [262143, 1, 262140, 0] }, breaks: 'Handing cards on to smaller patterns. Into the small ones no card with many holes fits, and here every partner has hardly any hole.', catches: ['Hands on to the smaller patterns', 'Takes the card itself'] },
    { name: 'The highest place', in: { cards: [131072, 196608, 65536, 131071] }, breaks: 'A table with only 17 places. The first two cards have a hole at place 17, the other two have none there.', catches: ['Looks only for the exact opposite'] },
    { name: 'Five hundred cards, nine places', size: 500, make: (r, n) => ({ cards: r.ints(n, 0, 511).map((x, i) => (i % 5 ? x | r.int(0, 511) : x)) }), breaks: 'Anything that is right for small cards only. Some of these have one partner among hundreds, some have none.', catches: ['Looks only for the exact opposite', 'Allows one closed place more at most', 'Hands on to the smaller patterns'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Comparing with all others. Cards with many holes find a partner late, or look through the whole box for nothing.', catches: ['each-with-each: python', 'Looks only for the exact opposite', 'Allows one closed place more at most'], near: ['each-with-each: js, java, cpp'] },
    { name: 'Largest size, many holes', size: 200000, make: (r, n) => ({ cards: r.ints(n, 0, 262143).map((x) => x | r.int(0, 262143)) }), breaks: 'Comparing with all others. Most cards have no partner here, and each of those is laid on 199,999 others.', catches: ['each-with-each', 'Looks only for the exact opposite'] },
    { name: 'Largest size, few holes', size: 200000, make: (r, n) => ({ cards: [...r.list(Math.max(1, n - 1), () => 1 + 2 * (1 << r.int(0, 16)) + (r.chance(0.5) ? 0 : 4)), 2].map((x) => x & 262143) }), want: ({ cards }) => cards.map((x, i) => (i === cards.length - 1 ? cards.findIndex((y) => !(y & 2)) : x & 2 ? -1 : cards.length - 1)), breaks: 'Going through all parts of the opposite pattern. With so few holes it has more than 30,000 parts, and only the very last ones are in the box.', catches: ['each-with-each', 'parts-of-the-opposite', 'Allows one closed place more at most'] },
    { name: 'Largest size, partners well hidden', size: 200000, make: (r, n) => { const gap = Math.max(2, Math.floor(n / 17)), at = (i) => Math.floor(i / gap); return { cards: range(n).map((i) => (i % gap === gap - 1 && at(i) < 17 ? 262142 - (2 << at(i)) : 1 + 2 * ((i * 7919) % 131072))) } }, want: ({ cards }) => { const open = cards.flatMap((x, i) => (x & 1 ? [] : [i])); return cards.map((x) => (x & 1 ? open.find((j) => !(cards[j] & x)) ?? -1 : cards.findIndex((y) => !(y & x)))) }, breaks: 'Laying each card only on those with few holes. Here all but 17 cards have a hole at place 0, and the 17 have holes nearly everywhere else.', catches: ['each-with-each', 'Looks only for the exact opposite'], near: ['parts-of-the-opposite: python'] },
  ],
  random: (r, n) => ({ cards: n ? r.ints(n, 0, 262143) : r.ints(r.int(1, 6), 0, r.pick([3, 7, 15])) }),
  worst: (n) => ({ cards: Array.from({ length: n }, (_, i) => 1 + 2 * (i % 131072)) }),
  approaches: [{ code: { js: `
function darkPartners(cards) {
  let full = 0;
  for (const card of cards) while (full < card) full = 2 * full + 1;
  const fits = new Int32Array(full + 1).fill(-1), partners = [];
  for (let i = 0; i < cards.length; i++) fits[cards[i]] = i;  //@ own
  for (let bit = 1; bit <= full; bit *= 2) {
    for (let p = 0; p <= full; p++) {
      if (p & bit && fits[p] < 0) {              //@ look
        fits[p] = fits[p - bit];                 //@ hand
      }
    }
  }
  for (let i = 0; i < cards.length; i++) {
    if (cards[i] === 0) {
      const other = i > 0 ? 0 : 1;
      partners.push(cards.length > 1 ? other : -1);  //@ empty
    } else {
      partners.push(fits[full - cards[i]]);      //@ keep
    }
  }
  return partners;                               //@ end
}
` } }],
}
