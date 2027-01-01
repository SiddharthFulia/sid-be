// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const from = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function chainOf(cards) {
  const way = [], seen = new Set()
  for (let at = cards.length ? 0 : -1; cards[at] && !seen.has(at); at = cards[at][1]) { seen.add(at); way.push(at) }
  return way
}
function box(order, see, pages) {
  const cards = pages.map((page, i) => [page, -1, see[i]])
  order.forEach((c, i) => { cards[c][1] = order[i + 1] ?? -1 })
  return cards
}
export default {
  level: 'medium',
  call: {
    name: 'copyCards',
    takes: { cards: { type: 'int[][]', label: 'Cards: page, next, see also', min: -1, max: 19999, least: 0, upTo: 20000, most: 4 } },
    gives: 'int[][]',
    valid({ cards }) {
      const n = cards.length
      if (cards.some((c) => c.length !== 3)) return 'Each card has three numbers: page, next card, see also.'
      if (cards.some(([, next, see]) => next >= n || see >= n)) return `There are only cards 0 to ${n - 1}.`
      const way = chainOf(cards)
      return n && (way.length < n || cards[way.at(-1)][1] !== -1) ? 'The chain has to begin at card 0, run once through all cards and end with -1.' : undefined
    },
  },
  examples: [
    {
      in: { cards: [[15, 2, 1], [40, 3, -1], [15, 1, 2], [28, -1, 0]] },
      out: [[15, 2, 1], [40, 3, -1], [15, 1, 2], [28, -1, 0], [15, 5, 6], [15, 6, 5], [40, 7, -1], [28, -1, 4]],
      why: 'The chain is 0, 2, 1, 3, so the copies get the numbers 4, 5, 6, 7 in this order. Card 0 says “see 1”, and the copy of card 1 is card 6.',
    },
    { in: { cards: [[7, 1, 0], [9, -1, 0]] }, out: [[7, 1, 0], [9, -1, 0], [7, 3, 2], [9, -1, 2]], why: 'Both cards say “see 0”. In the copies this becomes 2, the copy of card 0. A card may also name itself.' },
    { in: { cards: [[33, -1, -1]] }, out: [[33, -1, -1], [33, -1, -1]], why: 'One card without any arrow. Its copy looks the same.' },
  ],
  cases: [
    { name: 'No card', in: { cards: [] } },
    { name: 'A card that names itself', in: { cards: [[6, -1, 0]] } },
    { name: 'No notes at all', in: { cards: [[1, 2, -1], [3, -1, -1], [2, 1, -1]] } },
    { name: 'Every card names the last one', in: { cards: [[1, 3, 1], [4, -1, 1], [3, 1, 1], [2, 2, 1]] } },
    { name: 'Every card names the one before it', in: { cards: [[1, 1, -1], [2, 2, 0], [3, 3, 1], [4, -1, 2]] } },
    { name: 'All pages equal', in: { cards: [[8, 2, 3], [8, -1, 2], [8, 3, 1], [8, 1, 0]] } },
    { name: 'The chain runs backwards', in: { cards: [[5, 4, 2], [6, -1, 4], [7, 1, 0], [8, 2, 1], [9, 3, 3]] } },
    { name: '61 cards', in: { cards: box([0, ...from(1, 61).reverse()], from(0, 61).map((i) => (i * 7) % 61), from(0, 61)) } },
  ],
  large: [1000, 20000],
  random(r, n = r.int(0, 4)) {
    const order = n ? [0, ...r.shuffle(from(1, n))] : []
    return { cards: box(order, from(0, n).map(() => (r.chance(0.2) ? -1 : r.int(0, n - 1))), r.ints(n, 1, n > 4 ? 999 : 4)) }
  },
  worst: (n) => ({ cards: box([0, ...from(1, n).reverse()], from(0, n).map(() => (n > 1 ? 1 : 0)), from(0, n).map((i) => i % 1000)) }),
  approaches: [{ code: { js: `
function copyCards(cards) {
  const n = cards.length, first = n ? 0 : -1;
  for (let at = first, after; at !== -1; at = after) {
    after = cards[at][1];
    cards.push([...cards[at]]);                     //@ weave
    cards[at][1] = cards.length - 1;                //@ weave
  }
  for (let c = n; c < cards.length; c++) {
    const see = cards[c][2];
    if (see !== -1) cards[c][2] = cards[see][1];    //@ see write
  }
  for (let at = first, after; at !== -1; at = after) {
    const copy = cards[cards[at][1]];
    after = copy[1];
    cards[at][1] = after;                           //@ part
    copy[1] = after === -1 ? -1 : cards[after][1];  //@ part
  }
  return cards;                                     //@ end
}
` } }],
}
