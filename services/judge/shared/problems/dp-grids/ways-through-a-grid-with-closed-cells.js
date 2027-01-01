// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const reach = (market) => {
  const table = market.map((row) => Array(row.length).fill(0))
  market.forEach((row, r) => [...row].forEach((x, c) => { if (x === '.') table[r][c] = !r && !c ? 1 : (r ? table[r - 1][c] : 0) + (c ? table[r][c - 1] : 0) }))
  return table
}
const MOST = 2 ** 53
const crowded = (r, n) => {
  for (;;) {
    const table = upTo(n).map(() => Array(n).fill(0))
    for (const y of upTo(n)) for (const x of upTo(n)) { const sum = !y && !x ? 1 : (y ? table[y - 1][x] : 0) + (x ? table[y][x - 1] : 0); table[y][x] = sum < MOST / 4 && (!y && !x || r.chance(0.88)) ? sum : -1; if (table[y][x] < 0) table[y][x] = -0 }
    const market = table.map((row) => row.map((x) => (Object.is(x, -0) ? '#' : '.')).join(''))
    if (reach(market).at(-1).at(-1)) return market
  }
}
export default {
  level: 'easy',
  sections: ['matrices'],
  call: {
    name: 'countWays',
    takes: { market: { type: 'string[]', label: 'Rows of the market', least: 1, upTo: 100, most: 6 } },
    gives: 'long',
    valid({ market }) {
      if (!market[0].length || market.some((row) => row.length !== market[0].length)) return 'All rows of the market need the same number of fields, at least one.'
      if (market[0].length > 100) return 'At most 100 fields in a row, please.'
      if (market.some((row) => /[^.#]/.test(row))) return 'Only dots and # are allowed: free fields and stalls.'
      if (reach(market).some((row) => row.some((x) => x > MOST))) return 'These are too many ways. Put a few more stalls in the middle.'
    },
  },
  examples: [
    { in: { market: ['..#.', '....', '#...', '..#.'] }, out: 6, why: 'All ways go through the second row. In the first one a stall closes the way to the right, and another one closes the first column.' },
    { in: { market: ['....#.', '..#...'] }, out: 1, why: 'Two rows with a stall in each. Only who goes down on the fourth field of the first row gets past both.' },
    { in: { market: ['..#..'] }, out: 0, why: 'The market has one row, and the stall stands right across it.' },
  ],
  hidden: [
    { name: 'One free field', in: { market: ['.'] }, breaks: 'Counting steps. Entrance and exit are the same field, and to stand there is one way.' },
    { name: 'One field with a stall', in: { market: ['#'] }, breaks: 'Writing the 1 for the start without looking. A stall stands there, so nobody gets in.', catches: ['Does not look at the two corners'] },
    { name: 'A single column', in: { market: ['.', '.', '#', '.'] }, breaks: 'Filling the first column with ones. Behind the stall nobody arrives any more.', catches: ['Writes a 1 on all edges'] },
    { name: 'A stall at the exit', in: { market: ['..', '.#'] }, breaks: 'Returning the sum of the two neighbours of the last field without a look at the field itself.', catches: ['Does not look at the two corners'] },
    { name: 'Free behind the stall', in: { market: ['...', '#..', '...'] }, breaks: 'Giving up the row at a stall. The fields behind it can still be reached from above.', catches: ['Gives up the row at a stall'] },
    { name: 'An old number on the stall', in: { market: ['....', '..#.', '....'] }, breaks: 'Skipping a stall when only one row is kept. The number of the field above stays there and is added to the next ones.', catches: ['Leaves the old number on a stall'] },
    { name: 'A wall', in: { market: ['....', '####', '....'] }, breaks: 'A table that forgets what is above it. No way leads through a full row of stalls.', catches: ['Writes a 1 on all edges', 'Leaves the old number on a stall'] },
    { name: 'Only across a corner', in: { market: ['.#', '#.'] }, breaks: 'Stepping across the corner. The two free fields touch there, but such a step is not allowed.', catches: ['Also steps across corners'] },
    { name: 'An empty market, as large as allowed', size: 29, make: (r, n) => ({ market: r.list(n, () => '.'.repeat(n)) }), want: () => 7648690600760440, breaks: 'Counting in 32 bits. There are more than 7,000 million million ways, and nobody can walk them one by one.', catches: ['walk-every-way'] },
    { name: 'Largest size, a stall at the entrance', size: 100, make: (r, n) => ({ market: r.list(n, (i) => (i ? '.' : '#') + '.'.repeat(n - 1)) }), want: () => 0, breaks: 'Beginning with a 1 in any case. Nobody gets in, so all 9,999 free fields stay empty.', catches: ['Does not look at the two corners'] },
    { name: 'Largest size, one narrow lane', size: 100, make: (r, n) => ({ market: r.list(n, (i) => upTo(n).map((c) => (c === i || c === i + 1 ? '.' : '#')).join('')) }), want: () => 1, breaks: 'A number left over on any of the 9,801 stalls. The stairs in between allow exactly one way.', catches: ['Leaves the old number on a stall'] },
    { name: 'Largest size, a crowded market', size: 100, make: 'random', breaks: 'Walking every way. They split and meet again at hundreds of places, and the last rows are walked again for each of them.', catches: ['walk-every-way', 'Gives up the row at a stall'] },
  ],
  random: (r, n) => {
    if (n) return { market: crowded(r, n) }
    const cols = r.int(1, 5), share = r.pick([0.1, 0.25, 0.4])
    return { market: r.list(r.int(1, 5), () => upTo(cols).map(() => (r.chance(share) ? '#' : '.')).join('')) }
  },
  approaches: [{ code: { js: `
function countWays(market) {
  const cols = market[0].length;
  const line = new Array(cols).fill(0);
  line[0] = 1;                                             //@ begin
  for (const row of market) {
    for (let c = 0; c < cols; c++) {
      if (row[c] === "#") line[c] = 0;                     //@ stall
      else if (c > 0) line[c] += line[c - 1];              //@ add
    }
  }
  return line[cols - 1];                                   //@ end
}
` } }],
}
