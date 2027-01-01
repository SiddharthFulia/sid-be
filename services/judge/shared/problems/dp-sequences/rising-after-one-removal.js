// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  call: {
    name: 'canRise',
    takes: { cards: { type: 'int[]', label: 'Numbers on the cards', min: 1, max: 1000000, least: 1, upTo: 100000, most: 9 } },
    gives: 'bool',
  },
  examples: [
    { in: { cards: [2, 4, 9, 5, 7] }, out: true, why: 'Take out the 9, and 2, 4, 5, 7 rise. Taking out the 5 would not help, because the 7 is lower than the 9 as well.' },
    { in: { cards: [2, 5, 7, 3, 9] }, out: true, why: 'Here the 3 has to go. Without the 7, the 3 would still come after the 5.' },
    { in: { cards: [4, 6, 1, 3] }, out: false, why: 'There is only one place where the numbers fall, from 6 to 1. But without the 6 there is 4, 1, and without the 1 there is 6, 3.' },
    { in: { cards: [2, 5, 5, 5] }, out: false, why: 'Equal numbers do not rise. Two of the three fives would have to go.' },
  ],
  cases: [
    { name: 'One card', in: { cards: [6] } },
    { name: 'The largest number comes first', in: { cards: [1000000, 1, 2, 3] } },
    { name: 'They rise already', in: { cards: [1, 4, 5, 8] } },
    { name: 'One large card, low ones behind it', in: { cards: [1, 8, 3, 4, 6] } },
    { name: 'The last card is too small', in: { cards: [1, 2, 3, 1] } },
    { name: 'One fall, two cards too small', in: { cards: [1, 7, 8, 2, 3] } },
    { name: 'One pair of equal cards', in: { cards: [2, 4, 4, 7] } },
    { name: 'Two pairs of equal cards', in: { cards: [1, 3, 3, 5, 5, 8] } },
    { name: 'Three equal cards', in: { cards: [4, 4, 4] } },
    { name: 'Both cards of the fall are wrong', in: { cards: [3, 9, 1, 5] } },
    { name: 'Three cards, the last one too small', in: { cards: [3, 4, 1] } },
  ],
  large: [1000, 100000],
  random(r, n = null) {
    if (n) { const cards = range(0, n).map((i) => 5 * i + r.int(1, 5)); cards[r.int(0, n - 1)] = r.int(1, 5 * n); return { cards } }
    let last = 0
    const cards = range(0, r.int(1, 8)).map(() => (last += r.int(1, 3)))
    for (let k = r.pick([0, 1, 1, 2, 3]); k > 0; k--) cards[r.int(0, cards.length - 1)] = r.int(1, last)
    return { cards }
  },
  worst: (n) => ({ cards: range(0, n).map((i) => (i < n - 3 ? i + 5 : n - i)) }),
  approaches: [{ code: { js: `
function canRise(cards) {
  let all = 0, one = Infinity;                   //@ begin
  for (const card of cards) {
    const behind = one < card ? card : Infinity; //@ one
    one = Math.min(all, behind);                 //@ one
    all = all < card ? card : Infinity;          //@ all
  }
  return Math.min(all, one) < Infinity;          //@ end
}
` } }],
}
