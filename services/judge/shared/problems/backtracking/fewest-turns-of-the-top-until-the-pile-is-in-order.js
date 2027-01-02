// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const turn = (pile, k) => [...pile.slice(0, k).reverse(), ...pile.slice(k)]
const SIZES = [1, 15, 16, 18, 20, 21, 23, 24, 26, 27, 30, 31, 1000]
const real = (places) => ({ sizes: places.map((p) => SIZES[p - 1]) })
export default {
  level: 'very hard',
  sections: ['sorting', 'graph-search'],
  call: {
    name: 'fewestTurns',
    takes: { sizes: { type: 'int[]', label: 'Sizes, from the top', min: 1, max: 1000, least: 1, upTo: 13, most: 9 } },
    gives: 'int[]',
    valid: ({ sizes }) => (new Set(sizes).size < sizes.length ? 'No two books may have the same size.' : undefined),
  },
  same: (got, want, { sizes }) => {
    if (!Array.isArray(got) || got.length !== want.length || got.some((k) => !Number.isInteger(k) || k < 1 || k > sizes.length)) return false
    const end = got.reduce(turn, sizes)
    return end.every((s, i) => !i || end[i - 1] < s)
  },
  examples: [
    { in: { sizes: [21, 24, 18, 32, 29] }, out: [2, 4, 5, 4], why: 'The pile becomes 24 21 18 32 29, then 32 18 21 24 29, then 29 24 21 18 32, then 18 21 24 29 32. Three turns are not enough, and bringing down the largest book each time takes six.' },
    { in: { sizes: [30, 26, 14] }, out: [3], why: 'The whole pile is upside down, so turn all of it.' },
    { in: { sizes: [11, 19] }, out: [], why: 'The smaller book lies on top already.' },
  ],
  hidden: [
    { name: 'A single book', in: { sizes: [500] }, breaks: 'Turning something anyway, or looking for a pair in a pile of one. The answer is the empty list.' },
    { name: 'Two books, upside down', in: { sizes: [1000, 1] }, breaks: 'Stopping when all neighbours fit together. They do here, but the large book lies on top.', catches: ['Stops when all neighbours fit'] },
    { name: 'Four books, upside down', in: { sizes: [52, 47, 33, 20] }, breaks: 'The same with four. No pair in the pile is wrong, only the lowest book does not belong on the table.', catches: ['Stops when all neighbours fit'] },
    { name: 'Sizes with gaps', in: { sizes: [7, 8, 10, 9, 400] }, breaks: 'Comparing the sizes instead of their order. 10 and 400 are next to each other in size, but 7 and 9 are not.', catches: ['Takes sizes for places'] },
    { name: 'The bound is not enough', in: { sizes: [60, 110, 30, 45, 95, 80] }, breaks: 'Allowing only turns that mend a pair. Here every shortest row has a turn that mends nothing.', catches: ['Allows only turns that mend a pair'] },
    { name: 'A waste that pays', in: { sizes: [40, 55, 9, 12, 31, 28] }, breaks: 'Wasting a turn only when nothing can be mended. One turn mends a pair at once, but every shortest row begins with another one.', catches: ['Wastes a turn only when no pair can be mended'] },
    { name: 'Nine books, 7 turns', make: () => real([8, 9, 2, 1, 4, 3, 6, 7, 5]), breaks: 'The rule that a turn may never leave more wrong pairs than before. It costs nothing for any pile of up to eight books, but here it costs an eighth turn.', catches: ['Never makes one more pair wrong'], near: ['wave-by-wave'] },
    { name: 'Nine books, 8 turns', make: () => real([1, 9, 7, 8, 5, 6, 3, 2, 4]), breaks: 'The same rule. Of 362,880 orders of nine books there are only three for which it fails, and this is another one of them.', catches: ['Never makes one more pair wrong', 'Brings the largest down each time'], near: ['wave-by-wave'] },
    { name: 'Thirteen books, nearly in order', make: () => real([5, 1, 2, 3, 4, 9, 10, 11, 12, 13, 8, 7, 6]),  breaks: 'Calling it far from done because most books are not in their place. But only 4 pairs are wrong, and a few turns mend them all.', catches: ['Counts books in the wrong place'] },
    { name: 'Twelve books, one more wrong pair', make: () => real([3, 5, 10, 4, 1, 7, 6, 9, 8, 12, 11, 2]), breaks: 'Turning only where the number of wrong pairs does not rise. 11 turns are enough, but with that rule it takes 12.', catches: ['wave-by-wave', 'Never makes one more pair wrong'] },
    { name: 'Twelve books, 13 turns', make: () => real([6, 3, 4, 1, 5, 2, 7, 9, 11, 10, 12, 8]), breaks: 'Remembering every order that came up. Twelve books have 479 million orders, and this pile is 13 turns away from the right one.', catches: ['wave-by-wave'] },
    { name: 'Thirteen books, two and two', make: () => real([1, 3, 2, 5, 4, 7, 6, 9, 8, 11, 10, 13, 12]), breaks: 'Searching rows of 13 turns without a bound, each with 12 choices. Only 7 pairs are wrong, and all limits from 7 to 12 fail before 13 works.', catches: ['wave-by-wave', 'Allows only turns that mend a pair'] },
    { name: 'Thirteen books, one left over', make: () => real([1, 4, 3, 6, 5, 8, 7, 10, 9, 12, 11, 13, 2]), breaks: 'Being lucky. For every limit that is too small the whole search has to fail, in whatever order the turns are tried.', catches: ['wave-by-wave'] },
    { name: 'Thirteen books by chance', size: 13, make: 'random', breaks: 'Bringing the largest book down each time, which takes up to two turns for each book.', catches: ['wave-by-wave', 'Brings the largest down each time'] },
  ],
  random: (r, n = r.int(1, 6)) => ({ sizes: r.shuffle(Array.from({ length: n }, (_, i) => 3 * i + r.int(1, 3))) }),
  approaches: [{ code: { js: `
function fewestTurns(sizes) {
  const n = sizes.length;
  const order = [...sizes].sort((a, b) => a - b);
  const pile = [...sizes.map((size) => order.indexOf(size) + 1), n + 1];   //@ rank
  const isWrong = (upper, lower) => (Math.abs(upper - lower) !== 1 ? 1 : 0);
  const turns = [];

  function turn(k) {
    for (let i = 0, j = k - 1; i < j; i++, j--) {
      const book = pile[i];
      pile[i] = pile[j];
      pile[j] = book;
    }
  }

  function search(left, wrong) {
    if (wrong === 0) return true;
    for (let k = 2; k <= n; k++) {
      const after = wrong - isWrong(pile[k - 1], pile[k]) + isWrong(pile[0], pile[k]);   //@ bound
      if (after > left - 1) continue;
      turn(k);
      turns.push(k);                                      //@ turn
      if (search(left - 1, after)) return true;
      turns.pop();
      turn(k);
    }
    return false;                                         //@ stuck
  }

  let wrong = 0;
  for (let i = 0; i < n; i++) wrong += isWrong(pile[i], pile[i + 1]);   //@ count
  let limit = wrong;                                      //@ limit
  while (!search(limit, wrong)) limit++;                  //@ limit
  return turns;                                           //@ end
}
` } }],
}
