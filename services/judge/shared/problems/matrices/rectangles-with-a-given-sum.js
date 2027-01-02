// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const fill = (rows, cols, value) => range(0, rows).map((r) => range(0, cols).map((c) => value(r, c)))
export default {
  level: 'hard',
  sections: ['hashing', 'arrays'],
  call: {
    name: 'countBlocks',
    takes: {
      profit: { type: 'int[][]', label: 'Profit of each shop and week', min: -1000000000, max: 1000000000, least: 1, upTo: 8000, most: 5 },
      goal: { type: 'int', label: 'Total in the report', min: -1000000000, max: 1000000000 },
    },
    gives: 'long',
    valid({ profit }) {
      const weeks = profit[0].length
      if (!weeks || profit.some((row) => row.length !== weeks)) return 'Profit: every shop needs the same number of weeks, at least one.'
      if (Math.max(weeks, profit.length) > 8000 || Math.min(weeks, profit.length) > 20) return 'Profit: one side of the table has at most 8,000 entries, the other at most 20.'
    },
  },
  examples: [
    { in: { profit: [[2, 1, 6, -4], [3, -4, -1, 5], [-3, 2, 4, 2]], goal: 8 }, out: 5, why: 'Counted from 0: shops 0 and 1 in all weeks, all shops in weeks 1 and 2, shops 1 and 2 in all weeks and again without week 0, and shop 2 alone in weeks 1 to 3.' },
    { in: { profit: [[5, 5], [5, 5], [5, 5]], goal: 10 }, out: 7, why: 'Two neighbours make 10. 3 pairs lie side by side and 4 lie one above the other.' },
    { in: { profit: [[3, -3, 3]], goal: 0 }, out: 2, why: 'The first two weeks cancel each other, and so do the last two. An empty rectangle is none.' },
  ],
  hidden: [
    { name: 'A single number that fits', in: { profit: [[7]], goal: 7 }, breaks: 'Starting with an empty table of totals. Nothing stands in front of the first column, and this nothing has the total 0.', catches: ['Forgets that a block may begin in the first column'] },
    { name: 'A single number, wanted is 0', in: { profit: [[4]], goal: 0 }, breaks: 'Writing the total down first and asking afterwards. Then 4 finds itself, and an empty rectangle is counted.', catches: ['Writes a total down before it asks'] },
    { name: 'Quiet weeks around a good one', in: { profit: [[0, 0, 6, 0]], goal: 6 }, breaks: 'Remembering only that a total was there, not how often. In front of the 6 the total 0 was there three times.', catches: ['Notes only whether a total was there'] },
    { name: 'One shop with ups and downs', in: { profit: [[6, -4, 5, -2, 3, -1]], goal: 7 }, breaks: 'Moving the left edge on as soon as the total is too large. A loss that comes later can bring it down to 7 again.', catches: ['Shrinks a window when the total is too large'] },
    { name: 'One week, many shops', in: { profit: [[2], [-5], [3], [4], [-2], [2]], goal: 2 }, breaks: 'Looking for stretches inside the rows only. Here each row has a single number, and the blocks stand upright.', catches: ['Shrinks a window when the total is too large', 'Notes only whether a total was there'] },
    { name: 'Two strips, one below the other', in: { profit: [[1, 1], [2, 4]], goal: 5 }, breaks: 'Keeping the totals of the strip before. The first row leaves a 1 and a 2 behind, and 6 minus 1 is exactly 5.', catches: ['Keeps the totals of the strip before'] },
    { name: 'More than four billion', in: { profit: [[1000000000, 1000000000, 1000000000, 1000000000, 294967296]], goal: 0 }, breaks: 'Adding up in 32 bits. All five together are 4,294,967,296, which is exactly where such a number begins again at 0.', catches: ['Counts and adds in 32 bits'] },
    { name: 'Large losses', in: { profit: [[-1000000000, -1000000000], [-1000000000, -1000000000], [705032704, 0]], goal: 1000000000 }, breaks: 'Totals with 32 bits. The table adds up to −3,294,967,296, and there this number becomes 1,000,000,000.', catches: ['Counts and adds in 32 bits'] },
    { name: 'Every number is the same', in: { profit: [[-1000000000, -1000000000, -1000000000], [-1000000000, -1000000000, -1000000000]], goal: -1000000000 }, breaks: 'Counting equal numbers once. All six single numbers fit, and each stands at a place of its own.', catches: ['Forgets that a block may begin in the first column'] },
    { name: 'Twenty shops, twenty weeks', size: 20, make: (r, n) => ({ profit: fill(Math.min(20, n), Math.min(20, n), () => r.int(-5, 5)), goal: 3 }), breaks: 'Totals that stay from one strip to the next. 210 strips follow each other here, and each has to begin with nothing but the 0.', catches: ['Keeps the totals of the strip before', 'Forgets that a block may begin in the first column', 'Notes only whether a total was there', 'Shrinks a window when the total is too large'] },
    { name: 'A hundred shops, twenty weeks', size: 100, make: (r, n) => ({ profit: fill(n, Math.min(20, n), () => r.int(-9, 9)), goal: -4 }), breaks: 'A window that shrinks when the total is above −4. Nearly half of all numbers are losses, so this throws away blocks that would still fit.', catches: ['Shrinks a window when the total is too large'] },
    { name: 'Largest size, many shops', size: 8000, make: 'random', breaks: 'Pairs of shops. There are 32 million of them, but only 210 pairs of weeks. And all 6.7 billion rectangles one by one are too many anyway.', catches: ['every-rectangle'] },
    { name: 'Largest size, many weeks', size: 8000, make: (r, n) => ({ profit: fill(Math.min(20, n), n, () => r.int(-1000000000, 1000000000)), goal: 1000000000 }), breaks: 'Trying the last week of each rectangle one after the other. For one strip alone that makes 32 million rectangles.', catches: ['every-rectangle'] },
    { name: 'Largest size, no profit at all', size: 8000, make: (r, n) => ({ profit: fill(n, Math.min(20, n), () => 0), goal: 0 }), want: ({ profit: { length: n, 0: { length: m } } }) => (n * (n + 1) * m * (m + 1)) / 4, breaks: 'A counter with 32 bits. All rectangles fit, 6,720,840,000 of them, and such a counter ends at 2,147,483,647.', catches: ['every-rectangle', 'Counts and adds in 32 bits'] },
  ],
  random(r, n) {
    if (n) return { profit: fill(n, Math.min(20, n), () => r.int(-50, 50)), goal: r.int(-9, 9) }
    const high = r.pick([2, 4, 6]), rows = r.int(1, 4), cols = r.int(1, 5)
    return { profit: fill(rows, cols, () => r.int(-high, high)), goal: r.int(-high, high) }
  },
  worst: (n) => ({ profit: fill(n, Math.min(20, n), (r, c) => ((r * 37 + c * 53 + r * c) % 199) - 99), goal: 7 }),
  approaches: [{ code: { js: `
function countBlocks(profit, goal) {
  if (profit.length > profit[0].length) {
    profit = profit[0].map((_, c) => profit.map((row) => row[c]));   //@ turn
  }
  const rows = profit.length, cols = profit[0].length;
  let count = 0;                                         //@ begin
  for (let top = 0; top < rows; top++) {
    const column = new Array(cols).fill(0);              //@ new
    for (let bottom = top; bottom < rows; bottom++) {
      const seen = new Map([[0, 1]]);                    //@ empty
      let total = 0;                                     //@ empty
      for (let c = 0; c < cols; c++) {
        column[c] += profit[bottom][c];                  //@ press
        total += column[c];                              //@ walk
        count += seen.get(total - goal) ?? 0;            //@ ask
        seen.set(total, (seen.get(total) ?? 0) + 1);     //@ keep
      }
    }
  }
  return count;                                          //@ end
}
` } }],
}
