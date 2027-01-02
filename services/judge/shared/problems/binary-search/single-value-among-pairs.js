// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'loneCard',
    takes: { cards: { type: 'int[]', label: 'Cards, sorted', min: 0, max: 1000000, least: 1, upTo: 99999, most: 13 } },
    gives: 'int',
    valid({ cards }) {
      if (cards.some((x, i) => i && cards[i - 1] > x)) return 'Cards, sorted: no number may be smaller than the one before it.'
      const often = new Map()
      for (const x of cards) often.set(x, (often.get(x) ?? 0) + 1)
      const counts = [...often.values()]
      if (counts.some((n) => n > 2) || counts.filter((n) => n === 1).length !== 1) return 'Cards, sorted: every number has to be there twice, and exactly one only once.'
    },
  },
  examples: [
    { in: { cards: [3, 3, 6, 6, 8, 11, 11, 14, 14] }, out: 8, why: 'The pictures 3, 6, 11 and 14 are there twice. Only the card with number 8 has no partner.' },
    { in: { cards: [2, 5, 5, 9, 9] }, out: 2, why: 'The very first card is alone.' },
    { in: { cards: [1, 1, 4, 4, 7] }, out: 7, why: 'The last card is alone, so there is nothing behind it to compare it with.' },
  ],
  hidden: [
    { name: 'A single card', in: { cards: [5] }, breaks: 'Code that forgets that the last card can be the single one.', catches: ['Forgets that the last card can be the single one'] },
    { name: 'Three cards, the first alone', in: { cards: [0, 7, 7] }, breaks: 'Code that compares the middle with its right neighbour, at odd places too.', catches: ['Compares the middle with its right neighbour, at odd places too'] },
    { name: 'Three cards, the last alone', in: { cards: [1, 1, 2] }, breaks: 'Code that takes the first card that differs from the next one.', catches: ['Takes the first card that differs from the next one', 'Forgets that the last card can be the single one'] },
    { name: 'Between two pairs', in: { cards: [2, 2, 3, 4, 4] }, breaks: 'Code that takes the first card that differs from the next one.', catches: ['Takes the first card that differs from the next one'] },
    { name: 'Second place from the front', in: { cards: [1, 1, 5, 6, 6, 7, 7, 8, 8, 9, 9] }, breaks: 'Code that compares the middle with its right neighbour, at odd places too.', catches: ['Compares the middle with its right neighbour, at odd places too', 'Takes the first card that differs from the next one'] },
    { name: 'Just before the last pair', in: { cards: [1, 1, 2, 2, 3, 3, 4, 4, 6, 9, 9] }, breaks: 'Code that compares the middle with its right neighbour, at odd places too.', catches: ['Compares the middle with its right neighbour, at odd places too', 'Takes the first card that differs from the next one'] },
    { name: 'Behind three of four pairs', in: { cards: [1, 1, 3, 3, 4, 4, 6, 8, 8] }, breaks: 'Code that takes the first card that differs from the next one.', catches: ['Compares the middle with its right neighbour, at odd places too', 'Takes the first card that differs from the next one'] },
    { name: 'Thirteen cards, the last alone', in: { cards: [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7] }, breaks: 'Code that forgets that the last card can be the single one, or that takes the first card that differs from the next one.', catches: ['Takes the first card that differs from the next one', 'Forgets that the last card can be the single one'] },
    { name: 'Smallest and largest number', in: { cards: [0, 0, 1000000] }, breaks: 'Code that forgets that the last card can be the single one, or that takes the first card that differs from the next one.', catches: ['Takes the first card that differs from the next one', 'Forgets that the last card can be the single one'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Code that compares the middle with its right neighbour, at odd places too.', catches: ['Compares the middle with its right neighbour, at odd places too', 'Takes the first card that differs from the next one'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Code that forgets that the last card can be the single one.', catches: ['Compares the middle with its right neighbour, at odd places too', 'Takes the first card that differs from the next one', 'Forgets that the last card can be the single one'] },
  ],
  random(r, n = 2 * r.int(0, 6) + 1) {
    const pairs = Math.floor((n - 1) / 2), alone = r.int(0, pairs), cards = []
    let x = r.int(0, 3)
    for (let i = 0; i <= pairs; i++) { cards.push(x); if (i !== alone) cards.push(x); x += r.int(1, 4) }
    return { cards }
  },
  worst: (n) => ({ cards: range(0, 2 * Math.floor((n - 1) / 2) + 1).map((i) => 2 * (i >> 1)) }),
  approaches: [{ code: { js: `
function loneCard(cards) {
  let lo = 0, hi = cards.length >> 1;         //@ begin
  while (lo < hi) {
    const middle = (lo + hi) >> 1;            //@ look
    if (cards[2 * middle] === cards[2 * middle + 1]) {   //@ look
      lo = middle + 1;                        //@ equal
    } else {
      hi = middle;                            //@ differ
    }
  }
  return cards[2 * lo];                       //@ done
}
` } }],
}
