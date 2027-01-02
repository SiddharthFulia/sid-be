// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const gapsIn = (r, rows, columns, share) => upTo(rows).map(() => upTo(columns).map(() => (r.int(1, 100) <= share ? '#' : '.')).join(''))
export default {
  level: 'medium',
  sections: ['matrices', 'dp-grids'],
  call: {
    name: 'wonStarts',
    takes: { garden: { type: 'string[]', label: 'Rows of the garden', letters: '.#', lettersSay: 'only the dot and the sign #', least: 1, upTo: 1000, most: 6 } },
    gives: 'int',
    valid({ garden }) {
      if (garden.some((row) => row.length !== garden[0].length)) return 'All rows need the same length.'
      if (garden[0].length < 1 || garden[0].length > 1000) return 'A row has 1 to 1,000 places.'
    },
  },
  examples: [
    { in: { garden: ['..#.', '....', '.#..'] }, out: 6, why: 'Of the 10 slabs 4 are lost: row 0, column 3, row 1, column 1, row 2, column 0 and row 2, column 3, all counted from 0. From every other slab one step leads to one of these.' },
    { in: { garden: ['..#...'] }, out: 2, why: 'In a single row the snail can only go to the right. Left of the gap it stops as if the garden ended there.' },
    { in: { garden: ['.'] }, out: 0, why: 'The child who begins cannot move and has lost.' },
  ],
  hidden: [
    { name: 'Nothing but gaps', in: { garden: ['##', '##'] }, breaks: 'Counting places instead of slabs. Where there is no slab, no game can begin.', catches: ['Counts the gaps as won'] },
    { name: 'A gap at every step', in: { garden: ['.#.', '##.', '.#.'] }, breaks: 'Taking a gap for a lost slab. The snail may not go there, so it helps nobody.', catches: ['Takes a gap for a lost slab'] },
    { name: 'Only slantwise', in: { garden: ['.#.', '#.#', '.#.'] }, breaks: 'Overlooking the third step. Here it is the only one that is ever possible.', catches: ['Forgets the slantwise step'] },
    { name: 'The edge is no slab', in: { garden: ['...', '...'] }, breaks: 'Reading beyond the last row or column and taking what is found there for a lost slab.', catches: ['Steps over the edge'] },
    { name: 'One gap at the edge', in: { garden: ['....', '...#', '....', '....'] }, breaks: 'Counting with the pattern of a garden without gaps. That gives 12, but this gap makes two more slabs lost.', catches: ['Uses the pattern without gaps'] },
    { name: 'Different corners', in: { garden: ['#..#', '....', '....'] }, breaks: 'Filling in the marks from the top left. There the neighbours that count have no marks yet.', catches: ['Begins at the near corner'] },
    { name: 'One good step is enough', in: { garden: ['....', '.#..'] }, breaks: 'Asking that all steps lead to lost slabs. The child who moves may choose.', catches: ['Wants every step to be good'] },
    { name: 'One long row', size: 1000, make: (r, n) => ({ garden: ['.'.repeat(n)] }), want: ({ garden: [row] }) => row.length >> 1, breaks: 'Calling a function again for each next slab. In Python 1,000 open calls are too many.', catches: ['play-every-game: python'] },
    { name: 'Largest garden without gaps', size: 1000, make: 'worst', want: ({ garden }) => garden.length * garden[0].length - Math.ceil(garden.length / 2) * Math.ceil(garden[0].length / 2), breaks: 'Playing every game from every slab. With three steps to choose from, their number grows without bounds.', catches: ['play-every-game', 'Forgets the slantwise step'] },
    { name: 'Largest garden, a few gaps', size: 1000, make: (r, n) => ({ garden: gapsIn(r, n, n, 8) }), breaks: 'Asking about the same slab again and again. Thousands of ways lead to it, and its mark is always the same.', catches: ['play-every-game', 'Uses the pattern without gaps'] },
    { name: 'Wide and low', size: 1000, make: (r, n) => ({ garden: gapsIn(r, Math.max(2, n >> 3), n, 15) }), breaks: 'Mixing up rows and columns, which cannot be seen in a square garden.', catches: ['play-every-game', 'Begins at the near corner'] },
  ],
  random: (r, n) => ({ garden: n ? gapsIn(r, n, n, 20) : gapsIn(r, r.int(1, 4), r.int(1, 5), r.pick([0, 20, 35])) }),
  worst: (n) => ({ garden: upTo(n).map(() => '.'.repeat(n)) }),
  approaches: [{ code: { js: `
function wonStarts(garden) {
  const columns = garden[0].length;
  let below = Array(columns + 1).fill(false);        //@ begin
  let won = 0;                                       //@ begin
  for (let r = garden.length - 1; r >= 0; r--) {
    const here = Array(columns + 1).fill(false);
    for (let c = columns - 1; c >= 0; c--) {
      if (garden[r][c] === '#') continue;
      if (here[c + 1] || below[c] || below[c + 1]) { //@ look
        won++;                                       //@ won
      } else {
        here[c] = true;                              //@ lost
      }
    }
    below = here;                                    //@ next
  }
  return won;                                        //@ end
}
` } }],
}
