// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const linkOf = ({ upper, lower }, i) => [upper[i - 1] < upper[i] && lower[i - 1] < lower[i], upper[i - 1] < lower[i] && lower[i - 1] < upper[i]]
export default {
  level: 'medium',
  sections: ['greedy'],
  call: {
    name: 'fewestSwaps',
    takes: {
      upper: { type: 'int[]', label: 'Upper row', min: 0, max: 1000000000, least: 1, upTo: 200000, most: 8 },
      lower: { type: 'int[]', label: 'Lower row', min: 0, max: 1000000000, least: 1, upTo: 200000, most: 8 },
    },
    gives: 'int',
    valid(input) {
      if (input.upper.length !== input.lower.length) return 'Both rows need the same number of cards.'
      for (let i = 1; i < input.upper.length; i++) if (!linkOf(input, i).includes(true)) return `No swaps can make both rows rise from place ${i - 1} to place ${i}, counted from 0.`
      return undefined
    },
  },
  examples: [
    { in: { upper: [2, 7, 6, 10, 16, 20, 21], lower: [4, 3, 9, 13, 11, 13, 15] }, out: 2, why: 'Counted from 0, swap at places 1 and 3. Then the rows are 2, 3, 6, 13, 16, 20, 21 and 4, 7, 9, 10, 11, 13, 15. Going from left to right and swapping wherever a row falls takes 4 swaps.' },
    { in: { upper: [5, 2, 3, 4], lower: [1, 6, 7, 8] }, out: 1, why: 'Only the first pair is the wrong way round. Swapping the three others would do as well, but takes three swaps.' },
    { in: { upper: [3, 3], lower: [1, 5] }, out: 1, why: 'A 3 after a 3 does not rise. After one swap the rows are 3, 5 and 1, 3.' },
  ],
  hidden: [
    { name: 'One pair', in: { upper: [7], lower: [3] }, breaks: 'Code that wants the larger card in a certain row. A single card rises on its own, so nothing has to be done.' },
    { name: 'The first pair', in: { upper: [9, 2, 3, 4, 5], lower: [1, 10, 11, 12, 13] }, breaks: 'Taking the first pair as settled. Then all four others have to be swapped, and one swap at the start would do.', catches: ['Swaps wherever a row stops rising', 'Never swaps the first pair'] },
    { name: 'The first two pairs', in: { upper: [10, 11, 3, 4, 5, 6], lower: [1, 2, 12, 13, 14, 15] }, breaks: 'Forgetting to count a swap at the first place. Both pairs at the start have to be swapped, and that makes 2.', catches: ['Does not count a swap at the first place', 'Swaps wherever a row stops rising'] },
    { name: 'Equal cards side by side', in: { upper: [4, 4, 9], lower: [2, 8, 8] }, breaks: 'Comparing with “not smaller”. 4 after 4 and 8 after 8 would pass as rising, and nothing would be swapped.', catches: ['Lets equal neighbours pass'] },
    { name: 'Equal cards crosswise', in: { upper: [10, 11, 3, 12], lower: [1, 2, 12, 14] }, breaks: 'Letting the 12 below at the third place and the 12 above at the fourth pass crosswise. Then these two seem free of each other, and 1 swap seems enough.', catches: ['Lets equal neighbours pass'] },
    { name: 'A joint where both ways are open', in: { upper: [2, 6, 5, 8], lower: [0, 3, 7, 9] }, breaks: 'Trying the crossed way only if the straight one fails. At the second place both are open, so a swap there costs 1. Without the crossed way it seems to cost 2.', catches: ['Tries the crossed way only when it has to'] },
    { name: 'Two parts, two different choices', in: { upper: [1, 7, 3, 21, 12, 13, 14], lower: [6, 2, 8, 11, 22, 23, 24] }, breaks: 'One choice for the whole list: either these places or all others. The first three pairs need a swap in their middle, the last four one at their start.', catches: ['Chooses once for the whole list'] },
    { name: 'Nothing to do', in: { upper: [1, 2, 3, 4], lower: [11, 12, 13, 1000000000] }, breaks: 'Code that always swaps something, or that expects the two rows to mix.' },
    { name: 'Smallest and largest card', in: { upper: [0, 1000000000], lower: [999999999, 1] }, breaks: 'Not counting a swap at the first place. The two pairs fit only crosswise, so one of them is swapped, and either one costs 1.', catches: ['Does not count a swap at the first place'] },
    { name: 'Largest size, only the first is wrong', size: 200000, make: (r, n) => ({ upper: range(0, n).map((i) => (i ? i : 500000)), lower: range(0, n).map((i) => (i ? 500000 + i : 0)) }), want: () => 1, breaks: 'Repairing each fall where it shows. That swaps 199,999 pairs, although one is enough.', catches: ['every-set', 'Swaps wherever a row stops rising', 'Never swaps the first pair'] },
    { name: 'Largest size, every second pair', size: 200000, make: (r, n) => ({ upper: range(0, n).map((i) => (i % 2 ? 500000 : 0) + i), lower: range(0, n).map((i) => (i % 2 ? 0 : 500000) + i) }), want: ({ upper }) => upper.length >> 1, breaks: 'Trying sets of swaps, smaller ones first. The smallest set that works has 100,000 places.', catches: ['every-set'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'All shortcuts at once: thousands of short parts, each with a choice of its own.', catches: ['every-set', 'Swaps wherever a row stops rising', 'Chooses once for the whole list', 'Tries the crossed way only when it has to'] },
  ],
  random(r, n = r.int(1, 8)) {
    const step = n > 8 ? 4000 : 4, x = [r.int(0, step)], y = [r.int(0, step)]
    for (let i = 1; i < n; i++) {
      const top = r.chance(0.3) ? Math.max(x[i - 1], y[i - 1]) : 0
      x.push(Math.max(top, x[i - 1]) + r.int(1, step))
      y.push(Math.max(top, y[i - 1]) + r.int(1, step))
    }
    const turned = r.list(n, () => r.chance(0.45))
    return { upper: x.map((v, i) => (turned[i] ? y[i] : v)), lower: y.map((v, i) => (turned[i] ? x[i] : v)) }
  },
  worst: (n) => ({ upper: range(0, n).map((i) => 3 * i + (i % 5 ? 0 : 1)), lower: range(0, n).map((i) => 3 * i + 2) }),
  approaches: [{ code: { js: `
function fewestSwaps(upper, lower) {
  let total = 0, length = 1, ones = 0, state = 0;       //@ begin
  for (let i = 1; i < upper.length; i++) {
    const a = upper[i - 1], b = lower[i - 1], c = upper[i], d = lower[i];
    const straight = a < c && b < d;                    //@ look
    const crossed = a < d && b < c;                     //@ look
    if (straight && crossed) {
      total += Math.min(ones, length - ones);           //@ close
      length = ones = state = 0;                        //@ close
    } else if (crossed) {
      state = 1 - state;                                //@ turn
    }
    length++;                                           //@ join
    ones += state;                                      //@ join
  }
  return total + Math.min(ones, length - ones);         //@ end
}
` } }],
}
