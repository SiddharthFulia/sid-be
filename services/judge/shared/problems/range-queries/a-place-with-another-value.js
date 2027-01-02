// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const list = (xs) => (xs.length < 2 ? `${xs[0] ?? ''}` : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`)
const many = (n) => Math.max(1, Math.floor(n * 0.75))
const near = (r, n) => [r.int(0, n >> 4), r.int(n - 1 - (n >> 4), n - 1)]
export default {
  level: 'easy',
  sections: ['arrays'],
  call: {
    name: 'findOtherTiles',
    takes: {
      tiles: { type: 'int[]', label: 'Colour of each tile', min: 1, max: 100000, least: 1, upTo: 200000, most: 10 },
      checks: { type: 'int[][]', label: 'Checks: first, last, colour', min: 0, max: 199999, least: 1, upTo: 150000, most: 5 },
    },
    gives: 'int[]',
    valid({ tiles, checks }) {
      if (checks.some((x) => x.length !== 3)) return 'Each check has three numbers: the first tile, the last one and the colour.'
      if (checks.some(([a, b]) => a > b)) return 'A check ends before it begins.'
      if (checks.some((x) => x[1] >= tiles.length)) return `A check goes beyond the row. The last tile is ${tiles.length - 1}.`
      if (checks.some((x) => x[2] < 1 || x[2] > 100000)) return 'The colour of a check goes from 1 to 100,000.'
      return undefined
    },
  },
  same: (got, want, { tiles, checks }) => Array.isArray(got) && got.length === want.length && checks.every(([first, last, colour], k) => (want[k] === -1 ? got[k] === -1 : Number.isInteger(got[k]) && got[k] >= first && got[k] <= last && tiles[got[k]] !== colour)),
  examples: [
    { in: { tiles: [3, 3, 3, 5, 5, 3, 3, 3], checks: [[0, 7, 3], [0, 2, 3], [5, 7, 3], [3, 5, 5]] }, out: [4, -1, -1, 5], why: 'In the whole row tiles 3 and 4 have colour 5. Here 3 would be as right as 4. The stretches 0 to 2 and 5 to 7 are fine. In 3 to 5 only the last tile is wrong.' },
    { in: { tiles: [6, 2, 2], checks: [[0, 2, 2], [1, 2, 6], [1, 1, 2]] }, out: [0, 2, -1], why: 'In the first check only tile 0 is wrong. In the second both tiles are, so 1 is right as well.' },
  ],
  hidden: [
    { name: 'One tile, and it is wrong', in: { tiles: [100000], checks: [[0, 0, 1]] }, breaks: 'A way that needs a neighbour. And the answer is the place 0, not the colour 100,000 that lies there.', catches: ['Gives the colour instead of the place'] },
    { name: 'Only tile 0 is wrong', in: { tiles: [4, 9, 9, 9], checks: [[0, 3, 9], [1, 3, 9]] }, breaks: 'Taking place 0 for “nothing found”. It is a place like any other.', catches: ['Takes place 0 for nothing'] },
    { name: 'The wrong tile lies before the stretch', in: { tiles: [1, 2, 2, 2, 2], checks: [[2, 4, 2], [1, 1, 2], [0, 4, 2]] }, breaks: 'Jumping to the nearest tile with another colour and not looking whether it is still inside.', catches: ['Jumps out of the stretch'] },
    { name: 'All tiles equal, and all wrong', in: { tiles: [7, 7, 7, 7], checks: [[0, 3, 2], [1, 2, 7], [3, 3, 8]] }, breaks: 'Looking for a place where the colour changes. Here it never changes, and still each tile of the first check is wrong.', catches: ['Looks only for a change of colour'] },
    { name: 'Both ends right, the middle wrong', in: { tiles: [5, 5, 1, 5, 5], checks: [[0, 4, 5], [0, 1, 5], [3, 4, 5]] }, breaks: 'Looking at the two ends only. Tile 2 is the wrong one.', catches: ['Looks only at both ends'] },
    { name: 'The wrong one is far from the end', in: { tiles: [8, 3, 8, 8, 8, 8], checks: [[0, 5, 8], [2, 5, 8], [1, 4, 8]] }, breaks: 'Looking at the last tile and its neighbour only. The nearest other colour is four places away.', catches: ['Goes back by one tile only'] },
    { name: 'A stretch that does not begin at 0', in: { tiles: [2, 2, 6, 2, 2, 2], checks: [[1, 5, 2], [2, 3, 2], [2, 2, 2]] }, breaks: 'Counting the place from the start of the stretch. The wrong tile is number 2 of the row.', catches: ['Counts the place from the start of the stretch'] },
    { name: 'Three thousand tiles, by chance', size: 3000, make: 'random', breaks: 'Any slip at the border of a stretch. Long runs of one colour with single other tiles.', catches: ['Jumps out of the stretch', 'Looks only at both ends', 'Goes back by one tile only'] },
    { name: 'Largest size, short checks', size: 200000, make: 'random', breaks: 'Preparing something for each check that is as long as the whole row.' },
    { name: 'Largest size, one colour', size: 200000, make: (r, n) => ({ tiles: Array(n).fill(12), checks: r.list(many(n), () => [...near(r, n), 12]) }), breaks: 'Walking along equal tiles. All of them are right, so each of the 150,000 walks goes to the end.', catches: ['tile-by-tile'] },
    { name: 'Largest size, one wrong tile half way', size: 200000, make: (r, n) => { const tiles = Array(n).fill(40), at = (n >> 1) + r.int(0, n >> 6); tiles[at] = 41; return { tiles, checks: r.list(many(n), () => [...near(r, n), 40]) } }, breaks: 'Going from tile to tile, from either end. The only wrong one is half a row away.', catches: ['tile-by-tile'] },
  ],
  random: (r, n = 0) => {
    const size = n || r.int(1, 9), tiles = []
    while (tiles.length < size) { const colour = r.int(1, n ? 6 : 3), run = r.int(1, n ? 20 : 4); for (let k = 0; k < run && tiles.length < size; k++) tiles.push(colour) }
    return { tiles, checks: r.list(n ? many(n) : r.int(1, 5), () => { const a = r.int(0, size - 1), b = Math.min(size - 1, a + r.int(0, n ? 30 : 6)); return [a, b, r.int(0, 3) ? tiles[r.int(a, b)] : r.int(1, n ? 6 : 3)] }) }
  },
  worst: (n) => ({ tiles: Array(n).fill(1), checks: range(0, many(n)).map(() => [0, n - 1, 1]) }),
  approaches: [{ code: { js: `
function findOtherTiles(tiles, checks) {
  const other = [-1];                               //@ start
  for (let i = 1; i < tiles.length; i++) {
    other.push(tiles[i - 1] === tiles[i] ? other[i - 1] : i - 1);  //@ note
  }
  return checks.map(([first, last, colour]) => {    //@ end
    if (tiles[last] !== colour) return last;        //@ end-tile there
    return other[last] >= first ? other[last] : -1;  //@ jump
  });
}
` } }],
}
