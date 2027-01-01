// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'fewestSquares',
    takes: {
      width: { type: 'int', label: 'Width of the sheet', min: 1, max: 200, most: 9 },
      height: { type: 'int', label: 'Height of the sheet', min: 1, max: 200, most: 9 },
    },
    gives: 'int',
  },
  examples: [
    { in: { width: 7, height: 6 }, out: 5, why: 'Cut after 3 centimetres of the width. The left piece of 3 by 6 makes 2 squares of side 3, the right one of 4 by 6 makes one of side 4 and two of side 2.' },
    { in: { width: 2, height: 9 }, out: 6, why: 'Four squares of side 2 use up 8 centimetres of the height. The last strip is 2 by 1 and makes two more.' },
    { in: { width: 8, height: 8 }, out: 1, why: 'The sheet is a square. Nothing has to be cut.' },
  ],
  hidden: [
    { name: 'The smallest sheet', in: { width: 1, height: 1 }, breaks: 'Counting cuts instead of squares. This sheet needs no cut, but it is one square.' },
    { name: 'One cut is enough', in: { width: 6, height: 3 }, breaks: 'A loop over the cuts that ends just before the middle. The only good cut of this sheet leaves two equal halves.' },
    { name: 'A square that is not tiny', in: { width: 3, height: 3 }, breaks: 'Stopping only at 1 by 1. Then every sheet is cut down to single centimetres, and this one makes 9 squares instead of 1.', catches: ['Only the sheet of 1 by 1 counts as done'] },
    { name: 'One higher than wide', in: { width: 5, height: 6 }, breaks: 'Cutting off the largest square. It leaves a strip that makes 5 tiny ones, while 2 squares of side 3 and 3 of side 2 are only 5.', catches: ['Always cuts off the largest square'] },
    { name: 'The same sheet, turned', in: { width: 6, height: 5 }, breaks: 'Cutting only across the longer side. Here the first cut goes across the height, which is the shorter one: 3 and 2.', catches: ['Cuts only across the longer side'] },
    { name: 'Squares of two sizes', in: { width: 6, height: 4 }, breaks: 'Dividing everything by the largest common length. That gives 6 squares of side 2, but one of side 4 and two of side 2 do it as well.', catches: ['Cuts into equal squares'] },
    { name: 'Three in a row', in: { width: 6, height: 2 }, breaks: 'Always cutting in the middle. Two pieces of 3 by 2 make 3 squares each, and the three squares of side 2 are never found.', catches: ['Always cuts in the middle'] },
    { name: 'A long narrow sheet', in: { width: 9, height: 2 }, breaks: 'Filling the table only for sheets that are at least as wide as high, but reading the others too. The cell for 1 by 2 is still 0.', catches: ['Reads cells that were never filled'] },
    { name: 'Less would do without the cutter', size: 19, make: (r, n) => ({ width: n, height: Math.max(1, n - 3) }), breaks: 'Looking for squares that cover the sheet in any position. For 19 by 16 there is a way with 7, but no straight cut takes it apart.', catches: ['every-cut'] },
    { name: 'Largest size, a square', size: 200, make: (r, n) => ({ width: n, height: n }), want: () => 1, breaks: 'Beginning every sheet with the number of its square centimetres and hoping for the cuts. A square gets its 1 without a cut, no matter how large it is.', catches: ['Only the sheet of 1 by 1 counts as done'] },
    { name: 'Largest size, one centimetre wide', size: 200, make: (r, n) => ({ width: 1, height: n }), want: ({ height }) => height, breaks: 'A function that calls itself for every cut. Even this strip has more orders of cutting than can ever be tried.', catches: ['every-cut'] },
    { name: 'Largest size, nearly a square', size: 200, make: (r, n) => ({ width: n, height: n - 1 }), breaks: 'Cutting off the largest square. The strip behind it is one centimetre wide and makes as many squares as it is long.', catches: ['Always cuts off the largest square', 'every-cut'] },
    { name: 'Largest size, two to three', size: 200, make: (r, n) => ({ width: 2 * Math.floor(n / 3), height: 3 * Math.floor(n / 3) }), want: () => 3, breaks: 'Cutting into equal squares. They give 6, but the sheet falls into one large square and two of half its side.', catches: ['Cuts into equal squares', 'every-cut'] },
    { name: 'Largest size, by chance', size: 200, make: 'random', breaks: 'Cutting only in the middle. Good first cuts can lie anywhere, and with sides like these the middle is hardly ever one of them.', catches: ['Always cuts in the middle', 'every-cut'] },
  ],
  random: (r, n) => (n ? { width: r.int(Math.max(1, n - 40), n), height: n } : { width: r.int(1, 7), height: r.int(1, 7) }),
  approaches: [{ code: { js: `
function fewestSquares(width, height) {
  const fewest = Array.from({ length: height + 1 }, () => new Array(width + 1).fill(0));   //@ begin
  for (let h = 1; h <= height; h++) {
    for (let w = 1; w <= width; w++) {
      let least = w === h ? 1 : w * h;                     //@ square
      for (let c = 1; c <= w - c; c++) {
        least = Math.min(least, fewest[h][c] + fewest[h][w - c]);   //@ right
      }
      for (let c = 1; c <= h - c; c++) {
        least = Math.min(least, fewest[c][w] + fewest[h - c][w]);   //@ down
      }
      fewest[h][w] = least;
    }
  }
  return fewest[height][width];                            //@ end
}
` } }],
}
