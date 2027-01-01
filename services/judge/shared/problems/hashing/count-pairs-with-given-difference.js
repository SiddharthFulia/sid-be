// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'pairsApart',
    takes: {
      boards: { type: 'int[]', label: 'Lengths of the boards', min: 1, max: 1000000, least: 1, upTo: 100000, most: 8 },
      gap: { type: 'int', label: 'Difference', min: 0, max: 1000000 },
    },
    gives: 'int',
  },
  examples: [
    { in: { boards: [14, 9, 11, 3, 6, 9, 16, 11], gap: 5 }, out: 3, why: 'The pairs are 6 and 11, 9 and 14, 11 and 16. The second 9 and the second 11 make no new pairs.' },
    { in: { boards: [7, 2, 7, 5, 7], gap: 0 }, out: 1, why: 'Only the length 7 is there more than once. Three boards of 7 still make a single pair of lengths.' },
    { in: { boards: [10, 3, 8], gap: 4 }, out: 0, why: 'The differences are 7, 2 and 5. None of them is 4.' },
  ],
  cases: [
    { name: 'One board, gap 0', in: { boards: [4], gap: 0 } },
    { name: 'Two boards', in: { boards: [12, 3], gap: 9 } },
    { name: 'All lengths different, gap 0', in: { boards: [3, 1, 2], gap: 0 } },
    { name: 'Two lengths twice, gap 0', in: { boards: [8, 5, 8, 5], gap: 0 } },
    { name: 'A chain of steps', in: { boards: [2, 4, 6, 8, 10], gap: 2 } },
    { name: 'The partner is not the next one in order', in: { boards: [1, 2, 3, 4, 5, 6], gap: 3 } },
    { name: 'Lengths with one, two and three digits', in: { boards: [100, 9, 10, 99], gap: 1 } },
    { name: 'The gap is larger than every length', in: { boards: [5, 6, 7], gap: 1000000 } },
    { name: 'Longest and shortest', in: { boards: [1000000, 1, 1000000, 1], gap: 999999 } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 8)) {
    const boards = r.ints(n, 1, n > 8 ? Math.min(1000000, 3 * n) : 12)
    return { boards, gap: r.chance(0.3) ? 0 : r.int(1, n > 8 ? 60 : 5) }
  },
  worst: (n) => ({ boards: range(1, n + 1), gap: 1 }),
  approaches: [{ code: { js: `
function pairsApart(boards, gap) {
  const amount = new Map();
  for (const x of boards) {
    amount.set(x, (amount.get(x) ?? 0) + 1);    //@ tally
  }
  let count = 0;
  for (const [x, often] of amount) {
    if (gap === 0) {
      if (often > 1) count++;                   //@ twins two
    } else if (amount.has(x + gap)) {           //@ partner
      count++;                                  //@ found
    }
  }
  return count;                                 //@ end
}
` } }],
}
