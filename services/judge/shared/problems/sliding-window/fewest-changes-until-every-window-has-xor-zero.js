// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const cardsOf = (n) => `${n} ${n === 1 ? 'card' : 'cards'}`
export default {
  level: 'very hard',
  sections: ['bits', 'dp-grids'],
  call: {
    name: 'fewestNewCards',
    takes: {
      cards: { type: 'int[]', label: 'Numbers on the cards', min: 0, max: 4095, least: 1, upTo: 2000, most: 12 },
      k: { type: 'int', label: 'Cards in a show, k', min: 1, max: 2000, most: 12 },
    },
    gives: 'int',
    valid: ({ cards, k }) => (k > cards.length ? `Cards in a show, k: there are only ${cardsOf(cards.length)}, so k can be ${cards.length} at most.` : undefined),
  },
  examples: [
    { in: { cards: [2, 7, 6, 5, 1, 4, 5, 1, 6, 5], k: 3 }, out: 4, why: 'With 5, 1, 4 again and again every show has XOR 0. For that the 2, the 7 and both 6 are written anew.' },
    { in: { cards: [6, 3, 9, 2], k: 4 }, out: 1, why: 'There is one show only. Its XOR is 14, and any one of the four cards can make up for that.' },
    { in: { cards: [3, 5, 6, 3, 5], k: 3 }, out: 0, why: 'In binary 011, 101 and 110 cancel each other, and the row goes on in the same way.' },
  ],
  hidden: [
    { name: 'One card', in: { cards: [9], k: 1 }, breaks: 'Taking a single number for harmless. A show of one card has XOR 9, and only 0 is allowed.', catches: ['Takes the most frequent number everywhere'] },
    { name: 'Shows of one card', in: { cards: [0, 7, 0, 2, 7, 7], k: 1 }, breaks: 'Going for the most frequent number, here 7. Every card has to be 0.', catches: ['Takes the most frequent number everywhere'] },
    { name: 'One show only', in: { cards: [12, 5, 9], k: 3 }, breaks: 'Changing more than one card. 12 XOR 5 is 9, so here nothing has to be changed at all.' },
    { name: 'A column with a number from outside', in: { cards: [8, 3, 5, 8, 3, 5, 8, 3, 5, 8], k: 3 }, breaks: 'Choosing only among numbers that occur in a column. No choice has XOR 0, so one column of three cards gets an 11 or a 13.', catches: ['Never brings in a number from outside', 'Takes the most frequent number everywhere'] },
    { name: 'Lines of different length', in: { cards: [8, 3, 5, 8], k: 3 }, breaks: 'Counting the same number of cards in each column. The first one has two cards, the others have one.', catches: ['Takes all columns to be of equal length'] },
    { name: 'The cheapest column is not the shortest', in: { cards: [1, 8, 4, 1, 9, 4, 1, 3, 4, 1, 7, 4, 1], k: 3 }, breaks: 'Writing the shortest column anew. The one in the middle keeps only one card anyway, so giving it up costs one more.', catches: ['Writes the shortest column anew'] },
    { name: 'Two small steps instead of one big one', in: { cards: [5, 1, 6, 5, 2, 7, 5, 1, 6, 5, 2, 7, 5, 1, 6], k: 3 }, breaks: 'Giving up a whole column as soon as the most frequent numbers do not fit. Two columns with their second choice are cheaper.', catches: ['Writes the shortest column anew'] },
    { name: 'Repairs that go too far', in: { cards: [1, 6, 6, 6, 6, 6], k: 2 }, breaks: 'Repairing one show after the other from the left. The 1 is wrong, but every card behind it would be changed.', catches: ['Repairs one show after the other'] },
    { name: 'Shows that overlap', in: { cards: [3, 3, 5, 5, 6, 6], k: 2 }, breaks: 'Looking only at cards 1 and 2, 3 and 4, 5 and 6. The show from card 2 to 3 has XOR 6.', catches: ['Looks only at shows side by side'] },
    { name: 'Largest size, pairs of equal cards', size: 2000, make: (r, n, k = n >> 1) => { const line = r.ints(k, 0, 4095); line[0] = line.slice(1).reduce((a, x) => a ^ x, 1); return { cards: [...line, ...line, ...line.slice(0, n - 2 * k)], k } }, want: () => 2, breaks: 'Choosing only among numbers that occur. Everything repeats, but the XOR is 1, and one column of two cards has to give way.', catches: ['all-numbers-in-each-column', 'Never brings in a number from outside', 'Takes the most frequent number everywhere'] },
    { name: 'Largest size, one long show', size: 2000, make: (r, n) => { const cards = r.ints(n, 0, 4095); cards[0] = cards.slice(1).reduce((a, x) => a ^ x, 4095); return { cards, k: n } }, want: () => 1, breaks: 'A table with all pairs: 2,000 columns of one card, and one of them has to change.', catches: ['all-numbers-in-each-column', 'Takes the most frequent number everywhere'] },
    { name: 'Largest size, few numbers', size: 2000, make: (r, n) => ({ cards: [...r.list(n - 1, () => r.pick([1, 1, 1, 2, 2, 4, 8])), 4095], k: Math.max(1, Math.floor(n / 2.5)) }), breaks: 'Small slips: many columns have equal counts, and the last line is not full.', catches: ['all-numbers-in-each-column'] },
    { name: 'Largest size, by chance', size: 2000, make: 'random', breaks: 'Trying all 4,096 numbers for every XOR in each of 700 columns. Only three of them occur in a column.', catches: ['all-numbers-in-each-column', 'Repairs one show after the other', 'Looks only at shows side by side'] },
  ],
  random: (r, n = r.int(1, 9)) => {
    if (n > 12) return { cards: r.ints(n, 0, 4095), k: Math.max(1, Math.floor(n * 0.35)) }
    const k = r.int(1, Math.min(n, 4)), line = r.ints(k, 0, 7)
    return { cards: range(0, n).map((i) => (r.chance(0.6) ? line[i % k] : r.int(0, 7))), k }
  },
  worst: (n) => ({ cards: range(0, n).map((i) => (i * 7919 + 13) % 4096), k: Math.max(1, n >> 1) }),
  approaches: [{ code: { js: `
function fewestNewCards(cards, k) {
  const n = cards.length, columns = [];              //@ count
  let base = n, least = n;                           //@ count
  for (let column = 0; column < k; column++) {       //@ count
    const counts = new Map();                        //@ count
    for (let i = column; i < n; i += k) {            //@ count
      counts.set(cards[i], (counts.get(cards[i]) || 0) + 1);  //@ count
    }
    const top = Math.max(...counts.values());        //@ count
    base -= top;                                     //@ count
    least = Math.min(least, top);                    //@ count
    columns.push([counts, top]);                     //@ count
  }
  const limit = base + least;                        //@ limit
  let table = new Map([[0, base]]);                  //@ limit
  for (const [counts, top] of columns) {             //@ keep
    const fresh = new Map();                         //@ keep
    for (const [x, cost] of table) {                 //@ keep
      for (const [number, many] of counts) {         //@ keep
        const now = cost + top - many, old = fresh.get(x ^ number);  //@ keep
        if (now < (old === undefined ? limit : old)) fresh.set(x ^ number, now);  //@ keep
      }
    }
    table = fresh;                                   //@ keep
  }
  return table.has(0) ? table.get(0) : limit;        //@ end
}
` } }],
}
