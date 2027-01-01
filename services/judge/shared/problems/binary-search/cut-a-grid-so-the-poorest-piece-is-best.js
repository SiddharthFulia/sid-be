// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['matrices', 'greedy'],
  call: {
    name: 'poorestPiece',
    takes: {
      nuts: { type: 'int[][]', label: 'Nuts on each square', min: 0, max: 20000, least: 1, upTo: 400, most: 5 },
      across: { type: 'int', label: 'Cuts across the tray', min: 0, max: 399, most: 4 },
      down: { type: 'int', label: 'Cuts down in each strip', min: 0, max: 399, most: 5 },
    },
    gives: 'long',
    valid({ nuts, across, down }) {
      const cols = nuts[0].length
      if (!cols || nuts.some((row) => row.length !== cols)) return 'All rows of the tray need the same number of squares, at least one.'
      if (cols > 400) return 'The tray has at most 400 columns.'
      if (across >= nuts.length) return 'There are not enough rows for so many cuts across.'
      if (down >= cols) return 'There are not enough columns for so many cuts down.'
    },
  },
  examples: [
    { in: { nuts: [[8, 8, 6, 1, 2], [3, 0, 7, 6, 0], [8, 0, 1, 0, 8], [8, 2, 0, 1, 0]], across: 1, down: 2 }, out: 8, why: 'The first row is a strip of its own: 8, 8 and 6 + 1 + 2 = 9. The three other rows together have 19, 2, 8, 7 and 8 in their columns, and that makes pieces of 19, 10 and 15.' },
    { in: { nuts: [[5, 1, 1, 7, 2, 3]], across: 0, down: 2 }, out: 5, why: 'One row and no cut across: 5 + 1 = 6, then 1 + 7 = 8, then 2 + 3 = 5. All 19 nuts would do for 6 in each piece, but no cuts do that.' },
    { in: { nuts: [[4, 0], [0, 4], [3, 3]], across: 2, down: 1 }, out: 0, why: 'Three rows and three strips. In the first one, one of the two squares has no nut.' },
  ],
  hidden: [
    { name: 'One square', in: { nuts: [[7]], across: 0, down: 0 }, breaks: 'Dividing by the number of cuts. There are none, and the whole tray is one piece with 7 nuts.' },
    { name: 'One cut makes two pieces', in: { nuts: [[3, 9]], across: 0, down: 1 }, breaks: 'Taking the cuts for the number of pieces. One cut makes two, and the poorer one has 3 nuts.', catches: ['Takes the cuts for the number of pieces', 'Shares all nuts out evenly'] },
    { name: 'No nuts at all', in: { nuts: [[0, 0, 0], [0, 0, 0]], across: 1, down: 1 }, breaks: 'Closing a piece at every step because 0 is always enough. The answer has to be 0 and not the largest number tried.' },
    { name: 'A rich strip with a single rich square', in: { nuts: [[90, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]], across: 1, down: 2 }, breaks: 'Cutting a strip off as soon as its sum is large enough. Row 1 has 92 nuts, but two of its three pieces get only one.', catches: ['Looks only at the sum of a strip'] },
    { name: 'The last rows are poor', in: { nuts: [[6, 6], [1, 0], [1, 1]], across: 1, down: 1 }, breaks: 'Counting what is left at the end as a strip. After row 1 there are only three nuts for two pieces.', catches: ['Counts the poor rest as a strip'] },
    { name: 'Nuts on a slope', in: { nuts: [[9, 0, 0, 0], [0, 9, 0, 0], [0, 0, 9, 0], [0, 0, 0, 9]], across: 1, down: 1 }, breaks: 'Cutting through the whole tray with the same cut. The two strips have their nuts in different columns.', catches: ['Cuts down through the whole tray'] },
    { name: 'Uneven strips are better', in: { nuts: [[4, 0], [7, 7], [1, 2]], across: 1, down: 1 }, breaks: 'Making the strips equally rich first. 4 nuts against 17 is the fairest cut across, but then row 1 has a piece without nuts.', catches: ['Makes the strips equally rich first', 'Cuts down through the whole tray'] },
    { name: 'Two strips from the same nuts', in: { nuts: [[7, 7], [1, 1], [1, 1]], across: 1, down: 1 }, breaks: 'Forgetting to empty the column sums after a cut across. Then the 7s of row 1 count for the next strip again.', catches: ['Keeps the sums for the next strip'] },
    { name: 'A tray of medium size', size: 24, make: (r, n) => ({ nuts: range(0, n).map(() => r.ints(n, 0, 99)), across: Math.max(1, n >> 3), down: Math.max(1, n >> 2) }), breaks: 'Dividing all nuts by the number of pieces. That would only be right if every cut could be anywhere.', catches: ['Shares all nuts out evenly', 'Cuts down through the whole tray'] },
    { name: 'Largest size, by chance', size: 400, make: 'random', breaks: 'Working out the best cuts for each of the 80,200 strips that are possible.', catches: ['tables', 'Cuts down through the whole tray'] },
    { name: 'Largest size, every square a piece', size: 400, make: (r, n) => ({ nuts: range(0, n).map(() => r.ints(n, 7000, 20000)), across: n - 1, down: n - 1 }), want: ({ nuts }) => nuts.reduce((m, row) => row.reduce((a, b) => Math.min(a, b), m), Infinity), breaks: 'One cut too few or too many. Every square is a piece of its own, and the poorest square is the answer.', catches: ['tables', 'Takes the cuts for the number of pieces'] },
    { name: 'Largest size, the richest tray', size: 400, make: (r, n) => ({ nuts: range(0, n).map(() => Array(n).fill(20000)), across: 0, down: 3 }), want: ({ nuts }) => nuts.length * (nuts.length >> 2) * 20000, breaks: 'Adding up in 32 bits. The tray has 3.2 billion nuts, and a quarter of them lies in one piece.', catches: ['tables'] },
    { name: 'Largest size, mostly empty', size: 400, make: (r, n) => ({ nuts: range(0, n).map((y) => range(0, n).map((x) => ((x * 7 + y * 3) % 11 === 0 ? r.int(1, 20000) : 0))), across: n >> 4, down: n >> 4 }), breaks: 'A search that gets stuck at 0, because most squares are empty. Every piece can still get plenty of nuts.', catches: ['tables', 'Shares all nuts out evenly'] },
  ],
  random(r, n) {
    if (n > 8) return { nuts: range(0, n).map(() => r.ints(n, 0, 20000)), across: Math.max(1, Math.floor(n / 12)), down: Math.max(1, Math.floor(n / 9)) }
    const rows = n ?? r.int(1, 5), cols = n ?? r.int(1, 5), top = r.pick([3, 9])
    return { nuts: range(0, rows).map(() => range(0, cols).map(() => (r.chance(0.2) ? 0 : r.int(0, top)))), across: r.int(0, Math.min(rows - 1, 2)), down: r.int(0, Math.min(cols - 1, 2)) }
  },
  approaches: [{ code: { js: `
function poorestPiece(nuts, across, down) {
  let total = 0;
  for (const row of nuts) for (const x of row) total += x;   //@ begin
  let lo = 0, hi = Math.floor(total / ((across + 1) * (down + 1)));   //@ begin
  while (lo < hi) {
    const guess = Math.floor((lo + hi + 1) / 2);       //@ guess
    if (canCut(nuts, across, down, guess)) lo = guess;   //@ yes
    else hi = guess - 1;                               //@ no
  }
  return lo;                                           //@ done
}

function canCut(nuts, across, down, guess) {
  const cols = nuts[0].length, sums = new Array(cols).fill(0);
  let strips = 0;
  for (const row of nuts) {
    let pieces = 0, piece = 0;
    for (let c = 0; c < cols; c++) {
      sums[c] += row[c];                               //@ add
      piece += sums[c];                                //@ walk
      if (piece >= guess) {
        pieces++;                                      //@ piece
        piece = 0;                                     //@ piece
      }
    }
    if (pieces > down) {
      strips++;                                        //@ strip
      sums.fill(0);                                    //@ strip
    }
  }
  return strips > across;
}
` } }],
}
