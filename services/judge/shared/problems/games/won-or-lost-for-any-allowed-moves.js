// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const different = (r, k, least, most) => { const all = new Set(); while (all.size < k) all.add(r.int(least, most)); return [...all] }
export default {
  level: 'easy',
  sections: ['dp-sequences'],
  call: {
    name: 'lostPiles',
    takes: {
      n: { type: 'int', label: 'Largest pile', min: 0, max: 100000, most: 14 },
      moves: { type: 'int[]', label: 'Numbers you may take', min: 1, max: 100000, least: 1, upTo: 20, most: 5 },
    },
    gives: 'int[]',
    valid: ({ moves }) => (new Set(moves).size === moves.length ? undefined : 'Every number may stand in moves only once.'),
  },
  examples: [
    { in: { n: 9, moves: [2, 5] }, out: [0, 1, 4, 7, 8], why: 'With 0 or 1 chestnut nobody can move. From 4 the only move leads to 2, and there the other one takes the last two. From 9 you take 2 and leave 7, so 9 is not lost.' },
    { in: { n: 8, moves: [3, 1, 2] }, out: [0, 4, 8], why: 'With 4 chestnuts you leave 1, 2 or 3, and the other one takes them all. The same happens to you again at 8.' },
    { in: { n: 2, moves: [7, 4] }, out: [0, 1, 2], why: 'None of these piles has enough chestnuts for a move.' },
  ],
  hidden: [
    { name: 'Only the empty pile', in: { n: 0, moves: [1] }, breaks: 'Leaving the empty pile out of the answer, or reading the mark of pile 1, which does not exist here.' },
    { name: 'No number fits', in: { n: 4, moves: [6, 9] }, breaks: 'Looking at a pile below 0 and taking it for a lost one. Nobody can leave fewer than 0 chestnuts.', catches: ['Takes more than there is'] },
    { name: 'One chestnut stays behind', in: { n: 5, moves: [3] }, breaks: 'Believing that only the empty pile ends the game. At 1 and 2 nobody can move either.', catches: ['Knows only the empty pile as an end'] },
    { name: 'One good move and one bad', in: { n: 7, moves: [1, 6] }, breaks: 'Asking for all moves to be good. One move to a lost pile is enough to win.', catches: ['Wants every move to be good'] },
    { name: 'The large move is a trap', in: { n: 6, moves: [1, 3, 4] }, breaks: 'Always taking as many as possible. From 5 that leaves 1, a won pile. Taking 3 leaves 2 and wins.', catches: ['Always takes the largest number that fits'] },
    { name: 'A list with a gap', in: { n: 10, moves: [1, 2, 4] }, breaks: 'Using the rule for all numbers from 1 to k. Here 3 is missing, and the pattern is another one.', catches: ['Uses the rule for all numbers up to the largest'] },
    { name: 'The large number comes first', in: { n: 6, moves: [5, 2] }, breaks: 'Leaving the loop at the first number that is too large. The smaller one behind it would still fit.', catches: ['Stops at the first number that is too large'] },
    { name: 'Largest pile, one at a time', size: 100000, make: (r, n) => ({ n, moves: [1] }), want: ({ n }) => upTo((n >> 1) + 1).map((i) => 2 * i), breaks: 'Calling the function again for each smaller pile. 100,000 open calls are more than most languages allow.' },
    { name: 'Largest pile, twenty numbers', size: 100000, make: (r, n) => ({ n, moves: r.shuffle(upTo(20).map((i) => i + 1)) }), want: ({ n }) => upTo(Math.floor(n / 21) + 1).map((i) => 21 * i), breaks: 'Playing every game to its end. With twenty moves at each turn their number has tens of thousands of digits.', catches: ['Stops at the first number that is too large'] },
    { name: 'Largest pile, numbers by chance', size: 100000, make: (r, n) => ({ n, moves: different(r, Math.min(20, n), 1, Math.min(300, n)) }), breaks: 'Trusting that a pattern from the first few piles goes on. With such numbers it takes long to settle.', catches: ['Uses the rule for all numbers up to the largest', 'Always takes the largest number that fits'] },
    { name: 'Nothing but the whole pile', size: 100000, make: (r, n) => ({ n, moves: [n] }), want: ({ n }) => upTo(n), breaks: 'Taking more than there is, this time 99,999 times in a row. Only the largest pile is won.', catches: ['Takes more than there is', 'Knows only the empty pile as an end'] },
  ],
  random: (r, n) => (n ? { n, moves: different(r, Math.min(20, n), 1, Math.min(n, 400)) } : { n: r.int(0, 14), moves: different(r, r.int(1, 4), 1, 8) }),
  worst: (n) => ({ n, moves: [1, 2, 3, 4, 5, 6, 7, 8] }),
  approaches: [{ code: { js: `
function lostPiles(n, moves) {
  const won = Array(n + 1).fill(false);              //@ begin
  const lost = [];                                   //@ begin
  for (let pile = 0; pile <= n; pile++) {
    if (won[pile]) continue;
    lost.push(pile);                                 //@ lost
    for (const take of moves) {
      if (pile + take <= n) won[pile + take] = true; //@ mark
    }
  }
  return lost;                                       //@ end
}
` } }],
}
