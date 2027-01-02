// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'lowestCard',
    takes: { cards: { type: 'int[]', label: 'Cards from the top', min: 0, max: 1000000, least: 1, upTo: 100000, most: 10 } },
    gives: 'int',
    valid: ({ cards }) => cards.filter((x, i) => x >= cards[(i + 1) % cards.length]).length > 1 ? 'Cards from the top: the numbers have to rise all the way round, with one drop at most and no number twice.' : undefined,
  },
  examples: [
    { in: { cards: [17, 23, 28, 4, 9, 11, 14] }, out: 4, why: 'After 28 the numbers drop to 4. That is where the sorted order begins.' },
    { in: { cards: [6, 10, 13, 21] }, out: 6, why: 'This drum was not turned. The numbers only rise, so the first card is the smallest.' },
    { in: { cards: [32, 40, 47, 55, 8] }, out: 8, why: 'The smallest card is the very last one.' },
  ],
  hidden: [
    { name: 'One card', in: { cards: [9] }, breaks: 'Code that waits for a drop and has no answer without one.', catches: ['Waits for a drop and has no answer without one'] },
    { name: 'Two cards, turned', in: { cards: [8, 3] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Two cards, not turned', in: { cards: [3, 8] }, breaks: 'Code that compares the middle with the left end.', catches: ['Compares the middle with the left end', 'Waits for a drop and has no answer without one'] },
    { name: 'Turned by one card', in: { cards: [50, 2, 7, 15, 33] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Smallest exactly in the middle', in: { cards: [30, 41, 5, 12, 26] }, breaks: 'Code that throws the middle away when it goes left.', catches: ['Throws the middle away when it goes left'] },
    { name: 'Smallest just behind the middle', in: { cards: [12, 14, 19, 25, 1, 3, 6, 10] }, breaks: 'Code that compares the middle with the left end.', catches: ['Compares the middle with the left end'] },
    { name: 'Ten cards that only rise', in: { cards: [2, 3, 5, 8, 13, 21, 34, 55, 89, 144] }, breaks: 'Code that waits for a drop and has no answer without one, or that compares the middle with the left end.', catches: ['Compares the middle with the left end', 'Waits for a drop and has no answer without one'] },
    { name: 'Smallest and largest number', in: { cards: [999999, 1000000, 0, 1] }, breaks: 'Code that compares the middle with the left end.', catches: ['Compares the middle with the left end'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Code that throws the middle away when it goes left.', catches: ['Throws the middle away when it goes left'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Work that grows faster than it has to, on the input that makes the most of it.' },
  ],
  random(r, n = r.int(1, 9)) {
    let x = r.int(0, 8)
    const sorted = r.list(n, () => (x += r.int(1, n > 10 ? 10 : 6))), cut = r.int(0, n - 1)
    return { cards: [...sorted.slice(cut), ...sorted.slice(0, cut)] }
  },
  worst: (n) => ({ cards: [...range(1, n), 0] }),
  approaches: [{ code: { js: `
function lowestCard(cards) {
  let lo = 0, hi = cards.length - 1;          //@ begin
  while (lo < hi) {
    const middle = (lo + hi) >> 1;
    if (cards[middle] > cards[hi]) lo = middle + 1;   //@ later
    else hi = middle;                         //@ here
  }
  return cards[lo];                           //@ done
}
` } }],
}
