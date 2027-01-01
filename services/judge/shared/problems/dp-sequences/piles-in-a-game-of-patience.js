// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['binary-search'],
  call: {
    name: 'countPiles',
    takes: { cards: { type: 'int[]', label: 'Cards', min: 1, max: 1000000, least: 1, upTo: 50000, most: 9 } },
    gives: 'int',
  },
  examples: [
    { in: { cards: [8, 3, 9, 1, 5, 10, 6, 7] }, out: 4, why: 'The piles are 8, 3, 1 and 9, 5 and 10, 6 and 7. The cards 8, 9, 10 and 7 had to open a new one.' },
    { in: { cards: [6, 6, 2, 6] }, out: 2, why: 'The second 6 may lie on the first one, because equal is allowed. The last 6 cannot lie on the 2.' },
    { in: { cards: [9, 5, 4, 1] }, out: 1, why: 'Every card is smaller than the one before, so all go on one pile.' },
  ],
  cases: [
    { name: 'One card', in: { cards: [5] } },
    { name: 'Rising cards', in: { cards: [1, 2, 3, 4, 5] } },
    { name: 'All cards equal', in: { cards: [4, 4, 4, 4] } },
    { name: 'Two piles are covered in turn', in: { cards: [5, 8, 3, 4, 6] } },
    { name: 'Low card, then up again', in: { cards: [2, 5, 9, 1, 6, 7] } },
    { name: 'Each value twice', in: { cards: [1, 1, 2, 2, 3, 3] } },
    { name: 'Smallest and largest card', in: { cards: [1000000, 1, 1000000, 1] } },
    { name: 'New cards after low ones', in: { cards: [7, 2, 8, 1, 3, 9, 4] } },
  ],
  large: [1000, 50000],
  random: (r, n = r.int(1, 9)) => ({ cards: r.ints(n, 1, n > 9 ? 1000000 : r.pick([4, 9, 30])) }),
  worst: (n) => ({ cards: range(1, n + 1) }),
  approaches: [{ code: { js: `
function countPiles(cards) {
  const tops = [];
  for (const card of cards) {
    let low = 0, high = tops.length;             //@ start
    while (low < high) {
      const middle = (low + high) >> 1; //@ look
      if (tops[middle] < card) low = middle + 1; //@ look right
      else high = middle;                        //@ left
    }
    if (low === tops.length) {
      tops.push(card);                           //@ open
    } else {
      tops[low] = card;                          //@ put
    }
  }
  return tops.length;                            //@ end
}
` } }],
}
