// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'bestCards',
    takes: {
      cards: { type: 'int[]', label: 'Points on the cards', min: -1000, max: 1000, least: 1, upTo: 100000, most: 9 },
      k: { type: 'int', label: 'Cards to take k', min: 1, max: 100000, most: 3 },
    },
    gives: 'int',
    valid: ({ cards, k }) => (k > cards.length ? `Cards to take k: there ${cards.length === 1 ? 'is only 1 card' : `are only ${cards.length} cards`}, so k can be ${cards.length} at most.` : undefined),
  },
  examples: [
    { in: { cards: [4, 3, -1, 2, 9, 1], k: 3 }, out: 14, why: 'Take the 4 in front and the 1 and the 9 at the back. Whoever always takes the larger end gets 4, 3 and 1, and never comes to the 9.' },
    { in: { cards: [1, 2, 0, 8], k: 2 }, out: 9, why: 'One from each end, 1 + 8. The 2 and the 8 are the largest cards, but the 2 lies behind the 1.' },
    { in: { cards: [0, 2, 1, 8], k: 2 }, out: 9, why: 'Both cards from the back, 8 + 1. You need not take anything from the front.' },
    { in: { cards: [-3, -1, -5, -2], k: 2 }, out: -4, why: 'You have to take two cards, and all of them cost points. −3 and −1 cost the least.' },
  ],
  cases: [
    { name: 'One card', in: { cards: [-7], k: 1 } },
    { name: 'All cards have to be taken', in: { cards: [3, -8, 2, 4], k: 4 } },
    { name: 'The best ones lie in front', in: { cards: [9, 8, 1, 1, 1], k: 2 } },
    { name: 'The best ones lie at the back', in: { cards: [1, 1, 1, 8, 9], k: 2 } },
    { name: 'A large card out of reach', in: { cards: [1, 1, 2, 99, 1, 1, 1], k: 3 } },
    { name: 'A bad card in front of a good one', in: { cards: [4, 4, 0, 0, 20, -9], k: 3 } },
    { name: 'All cards alike', in: { cards: [5, 5, 5, 5, 5], k: 3 } },
    { name: 'Every total lies below 0', in: { cards: [-2, -9, -4, -4, -6, -1], k: 5 } },
    { name: 'Smallest and largest points', in: { cards: [1000, -1000, 1000, -1000], k: 3 } },
  ],
  large: [100000],
  random: (r, n = r.int(1, 8)) => ({ cards: r.ints(n, n > 10 ? -1000 : -4, n > 10 ? 1000 : 9), k: n > 10 ? n >> 2 : r.int(1, Math.min(3, n)) }),
  worst: (n) => ({ cards: Array.from({ length: n }, (_, i) => ((i * 37) % 201) - 100), k: Math.max(1, n >> 1) }),
  approaches: [{ code: { js: `
function bestCards(cards, k) {
  let sum = 0;
  for (let i = 0; i < k; i++) sum += cards[i];   //@ front
  let best = sum;                                //@ front
  for (let back = 1; back <= k; back++) {
    sum += cards[cards.length - back] - cards[k - back];   //@ swap
    best = Math.max(best, sum);                  //@ best
  }
  return best;                                   //@ end
}
` } }],
}
