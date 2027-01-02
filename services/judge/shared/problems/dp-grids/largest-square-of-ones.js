// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'medium',
  sections: ['matrices'],
  call: {
    name: 'largestTent',
    takes: { ground: { type: 'int[][]', label: 'Ground, 1 is dry', min: 0, max: 1, least: 1, upTo: 300, most: 5 } },
    gives: 'int',
    valid({ ground }) {
      if (!ground[0].length || ground.some((row) => row.length !== ground[0].length)) return 'Ground: all rows need the same number of pieces, at least one.'
      if (ground[0].length > 300) return 'Ground: at most 300 pieces in a row.'
    },
  },
  examples: [
    { in: { ground: [[0, 1, 1, 1, 1], [1, 1, 1, 1, 0], [1, 1, 1, 1, 1], [1, 0, 1, 1, 1]] }, out: 9, why: 'Three by three, in the rows 0 to 2 and the columns 1 to 3. A square of four by four would have to cover a puddle.' },
    { in: { ground: [[0, 1, 1], [1, 1, 0], [1, 0, 1]] }, out: 1, why: 'There are six dry pieces, but every square of two by two has a puddle in it.' },
    { in: { ground: [[1, 1, 1, 1]] }, out: 1, why: 'Four dry pieces in one row. A square with two rows does not fit in here.' },
    { in: { ground: [[0, 0], [0, 0]] }, out: 0, why: 'Puddles everywhere, so there is no place even for the smallest tent.' },
  ],
  hidden: [
    { name: 'One dry piece', in: { ground: [[1]] }, breaks: 'Code that forgets squares that end in the first row or column.', catches: ['Forgets squares that end in the first row or column'] },
    { name: 'All dry, more columns than rows', in: { ground: [[1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1]] }, breaks: 'Code that returns the side and not the number of pieces.', catches: ['Returns the side and not the number of pieces'] },
    { name: 'A puddle in the middle', in: { ground: [[1, 1, 1], [1, 0, 1], [1, 1, 1]] }, breaks: 'Code that looks only at the border of each square.', catches: ['Asks only above and on the left, not diagonally', 'Looks only at the border of each square'] },
    { name: 'A puddle inside a large square', in: { ground: [[1, 1, 1, 1], [1, 1, 0, 1], [1, 1, 1, 1], [1, 1, 1, 1]] }, breaks: 'Code that asks only above and on the left, not diagonally.', catches: ['Asks only above and on the left, not diagonally', 'Returns the side and not the number of pieces', 'Looks only at the border of each square'] },
    { name: 'Dry only in the first column', in: { ground: [[1, 0], [1, 0], [0, 0]] }, breaks: 'Code that forgets squares that end in the first row or column.', catches: ['Forgets squares that end in the first row or column'] },
    { name: 'The upper left corner is wet', in: { ground: [[0, 1], [1, 1]] }, breaks: 'Code that asks only above and on the left, not diagonally.', catches: ['Asks only above and on the left, not diagonally'] },
    { name: 'A small one first, a larger one later', in: { ground: [[1, 1, 0, 0, 0], [1, 1, 1, 1, 1], [0, 0, 1, 1, 1], [0, 0, 1, 1, 1]] }, breaks: 'Code that returns the side and not the number of pieces.', catches: ['Returns the side and not the number of pieces'] },
    { name: 'Dry like a chessboard', in: { ground: [[1, 0, 1, 0], [0, 1, 0, 1], [1, 0, 1, 0]] }, breaks: 'The smaller of two values where the larger one is meant, or the other way round.' },
    { name: 'A cross of dry pieces', in: { ground: [[0, 1, 1, 0], [1, 1, 1, 1], [1, 1, 1, 1], [0, 1, 1, 0]] }, breaks: 'Code that asks only above and on the left, not diagonally.', catches: ['Asks only above and on the left, not diagonally', 'Returns the side and not the number of pieces'] },
    { name: 'One wet piece at the edge', in: { ground: [[1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 0]] }, breaks: 'Code that returns the side and not the number of pieces.', catches: ['Returns the side and not the number of pieces'] },
    { name: 'Random, size 300', size: 300, make: 'random', breaks: 'Code that looks only at the border of each square.', catches: ['Asks only above and on the left, not diagonally', 'Returns the side and not the number of pieces', 'Looks only at the border of each square'] },
    { name: 'Hardest, size 300', size: 300, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try every corner and every size” runs out of time here.', catches: ['every-corner-every-size', 'Returns the side and not the number of pieces'] },
  ],
  random(r, n) {
    const rows = n ?? r.int(1, 4), cols = n ? n - r.int(0, 6) : r.int(1, 5), dry = n ? 0.98 : r.pick([0.4, 0.7, 0.9])
    return { ground: r.list(rows, () => r.list(cols, () => (r.chance(dry) ? 1 : 0))) }
  },
  worst: (n) => ({ ground: upTo(n).map((r) => upTo(n).map((c) => (r === n - 1 && c === n - 1 ? 0 : 1))) }),
  approaches: [{ code: { js: `
function largestTent(ground) {
  const cols = ground[0].length, side = new Array(cols + 1).fill(0);   //@ begin
  let best = 0;
  for (const row of ground) {
    let corner = 0;                              //@ row
    for (let c = 1; c <= cols; c++) {
      const above = side[c];
      side[c] = row[c - 1] ? 1 + Math.min(above, side[c - 1], corner) : 0;   //@ dry
      corner = above;                            //@ dry
      best = Math.max(best, side[c]);            //@ dry
    }
  }
  return best * best;                            //@ end
}
` } }],
}
