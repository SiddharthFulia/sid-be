// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'hard',
  sections: ['dp-advanced'],
  call: {
    name: 'mostPoints',
    takes: { cards: { type: 'int[]', label: 'Numbers on the cards', min: 0, max: 100, least: 1, upTo: 200, most: 5 } },
    gives: 'int',
  },
  examples: [
    { in: { cards: [4, 2, 6, 5, 3] }, out: 244, why: 'First the 2 for 4 · 2 · 6 = 48. Now the 6 lies between 4 and 5 and brings 120. Then the 5 brings 4 · 5 · 3 = 60, the 3 brings 12, and the 4 alone brings 4.' },
    { in: { cards: [2, 2, 2] }, out: 14, why: 'The middle card first, for 2 · 2 · 2 = 8. Then the other two bring 1 · 2 · 2 = 4 and 2. Begun at an end it would be 4 + 4 + 2 = 10.' },
    { in: { cards: [5, 0, 6] }, out: 36, why: 'The 0 brings nothing at any time. Once it is gone, 5 and 6 lie side by side: 30 + 6.' },
  ],
  hidden: [
    { name: 'A single card', in: { cards: [7] }, breaks: 'Counting a missing neighbour as 0. The card lies alone and still brings 1 · 7 · 1 points.', catches: ['Counts a missing neighbour as 0'] },
    { name: 'A single zero', in: { cards: [0] }, breaks: 'Code that starts the best sum at −1 or takes a 0 for “not worked out yet”. The answer itself is 0.' },
    { name: 'The smallest in the middle', in: { cards: [9, 1, 8] }, breaks: 'Keeping the neighbours of the start. Without the 1 the 9 lies beside the 8, which is worth 72 points.', catches: ['Keeps the neighbours from the start'] },
    { name: 'All the same', in: { cards: [3, 3, 3, 3] }, breaks: 'Forgetting that the ends are worth less. The two in the middle bring 27 each, then 9 and 3 are left.', catches: ['Treats both parts as rows of their own'] },
    { name: 'Rising', in: { cards: [1, 2, 3, 4, 5] }, breaks: 'Taking the smallest card first. The 1 is worth more as a neighbour that is not there than as a card, but the 2 is not.', catches: ['Takes the smallest card first'] },
    { name: 'The largest gain is a trap', in: { cards: [4, 2, 5, 3] }, breaks: 'Taking the card that brings the most right now. It is a large one, and then it is missing as a neighbour.', catches: ['Takes the card with the largest gain'] },
    { name: 'A hundred between small ones', in: { cards: [1, 100, 2, 3] }, breaks: 'Taking the 100 too early. It should stay until the 3 and the 2 have been multiplied with it.', catches: ['Takes the card with the largest gain'] },
    { name: 'Two zeros', in: { cards: [6, 0, 0, 2, 7] }, breaks: 'Cutting the row at a zero. Both zeros go first, and then the 2 lies between 6 and 7.', catches: ['Keeps the neighbours from the start'] },
    { name: 'Largest size, every card 100', size: 200, make: (r, n) => ({ cards: Array(n).fill(100) }), want: () => 198010100, breaks: 'Trying every order. Here they are nearly all equally good, and none can be given up early.', catches: ['every-order'] },
    { name: 'Largest size, only zeros', size: 200, make: (r, n) => ({ cards: Array(n).fill(0) }), want: () => 0, breaks: 'A memory in which 0 stands for “not known yet”. Every result is 0 here, so nothing would ever be remembered.', catches: ['every-order'] },
    { name: 'Largest size, by chance', size: 200, make: 'random', breaks: 'Any rule that looks only at the cards of this moment, such as the smallest one or the one with the largest gain.', catches: ['Takes the smallest card first', 'Takes the card with the largest gain', 'every-order'] },
  ],
  random: (r, n = r.int(1, 5)) => ({ cards: r.ints(n, 0, n > 5 ? 100 : 9) }),
  worst: (n) => ({ cards: upTo(n).map((i) => 1 + ((i * 37) % 100)) }),
  approaches: [{ code: { js: `
function mostPoints(cards) {
  const row = [1, ...cards, 1], n = row.length;            //@ ends
  const most = row.map(() => new Array(n).fill(0));
  for (let wide = 2; wide < n; wide++) {                   //@ wide
    for (let left = 0; left + wide < n; left++) {
      const right = left + wide;
      for (let last = left + 1; last < right; last++) {
        const gain = row[left] * row[last] * row[right];   //@ last
        const sum = most[left][last] + gain + most[last][right];   //@ last
        most[left][right] = Math.max(most[left][right], sum);   //@ last
      }
    }
  }
  return most[0][n - 1];                                   //@ end
}
` } }],
}
