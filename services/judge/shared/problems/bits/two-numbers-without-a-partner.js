// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'lonelyCards',
    takes: { cards: { type: 'int[]', label: 'Numbers on the cards', min: 0, max: 1000000000, least: 2, upTo: 100000, most: 10 } },
    gives: 'int[]',
    valid({ cards }) {
      const seen = new Map()
      for (const x of cards) seen.set(x, (seen.get(x) ?? 0) + 1)
      const often = [...seen].find(([, n]) => n > 2)
      if (often) return `Numbers on the cards: ${often[0]} stands there ${often[1]} times, and there are only two cards of each.`
      const alone = [...seen].filter(([, n]) => n === 1).length
      if (alone !== 2) return `Numbers on the cards: exactly two numbers have to stand there once, here it is ${alone || 'none'}.`
    },
  },
  same: 'any order',
  examples: [
    { in: { cards: [6, 9, 10, 3, 10, 9, 3, 12] }, out: [6, 12], why: '3, 9 and 10 are there twice. The 6 and the 12 have lost their partners.' },
    { in: { cards: [7, 4] }, out: [7, 4], why: 'Only two cards are left, and they do not match.' },
    { in: { cards: [5, 0, 8, 1, 8, 1] }, out: [5, 0], why: 'The two cards with the 8 and the two with the 1 belong together. A picture may have the number 0.' },
  ],
  hidden: [
    { name: 'The 0 is alone', in: { cards: [3, 14, 3, 0] }, breaks: 'Code that leaves out the number 0.', catches: ['Always moves on by two in the sorted row', 'Leaves out the number 0'] },
    { name: 'The 0 is alone, the other one is odd', in: { cards: [0, 6, 6, 9] }, breaks: 'Code that always moves on by two in the sorted row, or that leaves out the number 0.', catches: ['Always moves on by two in the sorted row', 'Leaves out the number 0'] },
    { name: 'Both are even', in: { cards: [8, 5, 5, 2, 9, 9] }, breaks: 'Code that splits by even and odd instead of by a bit that differs.', catches: ['Splits by even and odd instead of by a bit that differs', 'Compares the result of & with 1', 'Always moves on by two in the sorted row'] },
    { name: 'Both are odd', in: { cards: [1, 1, 13, 2, 9, 2] }, breaks: 'Code that compares the result of & with 1.', catches: ['Splits by even and odd instead of by a bit that differs', 'Compares the result of & with 1'] },
    { name: 'Neighbouring numbers', in: { cards: [11, 40, 12, 40] }, breaks: 'Code that separates the cards by their highest binary digit: 11 and 12 have the same one.' },
    { name: 'The first and the last card', in: { cards: [100, 7, 9, 9, 7, 10] }, breaks: 'Code that splits by even and odd instead of by a bit that differs, or that compares the result of & with 1.', catches: ['Splits by even and odd instead of by a bit that differs', 'Compares the result of & with 1'] },
    { name: 'They differ only in the highest bit', in: { cards: [536870919, 20, 7, 20] }, breaks: 'Code that always moves on by two in the sorted row, or that splits by even and odd instead of by a bit that differs.', catches: ['Splits by even and odd instead of by a bit that differs', 'Compares the result of & with 1', 'Always moves on by two in the sorted row'] },
    { name: 'The largest numbers', in: { cards: [1000000000, 5, 999999999, 5] }, breaks: 'Keys made of 32-bit halves, or a list with a place for every possible number. Here the numbers go up to a billion.' },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Code that always moves on by two in the sorted row.', catches: ['Always moves on by two in the sorted row'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Work that grows faster than it has to, on the input that makes the most of it.' },
  ],
  random(r, n) {
    const half = Math.max(1, Math.floor((n ?? r.int(2, 10)) / 2)), values = new Set()
    while (values.size <= half) values.add(n ? r.int(0, 1000000000) : r.int(0, 15))
    const all = [...values]
    return { cards: r.shuffle([...all, ...all.slice(2)]) }
  },
  worst: (n) => { const half = Math.max(1, Math.floor(n / 2)); return { cards: [...range(0, half + 1), ...range(0, half - 1)] } },
  approaches: [{ code: { js: `
function lonelyCards(cards) {
  let mix = 0;
  for (const card of cards) {
    mix ^= card;                                 //@ mix
  }
  const bit = mix & -mix;                        //@ pick
  let one = 0, other = 0;
  for (const card of cards) {
    if ((card & bit) !== 0) one ^= card;         //@ one
    else other ^= card;                          //@ other
  }
  return [one, other];                           //@ end
}
` } }],
}
