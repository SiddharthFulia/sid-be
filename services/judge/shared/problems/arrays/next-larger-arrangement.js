// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['two-pointers'],
  call: {
    name: 'nextArrangement',
    takes: { cards: { type: 'int[]', label: 'Cards of today', min: 0, max: 1000000, least: 1, upTo: 20000, most: 7 } },
    gives: 'int[]',
  },
  examples: [
    { in: { cards: [2, 1, 4, 3, 1] }, out: [2, 3, 1, 1, 4], why: 'With 2 1 in front the cards 4 3 1 are already in their largest order. So the second card has to go up, from 1 to 3, and the rest follows as small as possible.' },
    { in: { cards: [4, 3, 3] }, out: [3, 3, 4], why: 'Falling from left to right, this is the last arrangement. After it comes the first.' },
    { in: { cards: [6, 8, 9] }, out: [6, 9, 8], why: 'The smallest step forward changes only the last two cards.' },
  ],
  hidden: [
    { name: 'One card', in: { cards: [5] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'All cards equal', in: { cards: [7, 7, 7] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Two cards', in: { cards: [1, 2] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'The first card has to go up', in: { cards: [1, 5, 4, 3, 2] }, breaks: 'Code that swaps with the right neighbour in place of the smallest larger card.', catches: ['Leaves the end in its falling order', 'Swaps with the right neighbour in place of the smallest larger card'] },
    { name: 'Equal cards behind the one that rises', in: { cards: [2, 3, 3, 2, 2] }, breaks: 'Code that takes an equal card for a larger one.', catches: ['Leaves the end in its falling order', 'Takes an equal card for a larger one'] },
    { name: 'An equal pair at the end', in: { cards: [3, 1, 2, 2] }, breaks: 'Code that leaves the end in its falling order.', catches: ['Leaves the end in its falling order'] },
    { name: 'Numbers with one, two and three digits', in: { cards: [9, 100, 10] }, breaks: 'Code that swaps with the right neighbour in place of the smallest larger card, or that leaves the end in its falling order.', catches: ['Leaves the end in its falling order', 'Swaps with the right neighbour in place of the smallest larger card'] },
    { name: 'The last of 720', in: { cards: [6, 5, 4, 3, 2, 1] }, breaks: 'Code that stays at the last arrangement.', catches: ['Stays at the last arrangement'] },
    { name: 'Smallest and largest number', in: { cards: [0, 1000000, 0] }, breaks: 'Code that takes an equal card for a larger one.', catches: ['Takes an equal card for a larger one'] },
    { name: 'Random, size 20,000', size: 20000, make: 'random', breaks: 'Ways that are right but too slow. “Write all arrangements down in order” runs out of time here.', catches: ['write-all-down', 'Leaves the end in its falling order', 'Swaps with the right neighbour in place of the smallest larger card'] },
    { name: 'Hardest, size 20,000', size: 20000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Write all arrangements down in order” runs out of time here.', catches: ['write-all-down', 'Leaves the end in its falling order', 'Swaps with the right neighbour in place of the smallest larger card'], near: ['raise-and-sort: python'] },
  ],
  random(r, n = r.int(1, 6)) {
    const cards = r.ints(n, 0, n > 6 ? 1000000 : r.pick([2, 4, 9]))
    // Behind a random place the cards fall already
    const cut = r.int(0, n)
    return { cards: [...cards.slice(0, cut), ...cards.slice(cut).sort((a, b) => b - a)] }
  },
  worst: (n) => ({ cards: [1, ...range(0, n - 1).map((i) => n - i)] }),
  approaches: [{ code: { js: `
function nextArrangement(cards) {
  let i = cards.length - 2;                          //@ start
  while (i >= 0 && cards[i] >= cards[i + 1]) i--;    //@ fall on
  if (i >= 0) {
    let j = cards.length - 1;
    while (cards[j] <= cards[i]) j--;                //@ partner next
    [cards[i], cards[j]] = [cards[j], cards[i]];     //@ swap
  }
  for (let lo = i + 1, hi = cards.length - 1; lo < hi; lo++, hi--) {
    [cards[lo], cards[hi]] = [cards[hi], cards[lo]]; //@ turn
  }
  return cards;                                      //@ end
}
` } }],
}
