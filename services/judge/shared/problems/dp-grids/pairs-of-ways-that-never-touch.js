// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const M = 1000003
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
function narayana(rows, cols) {
  const over = (n, k) => { let out = 1n; for (let i = 1n; i <= BigInt(k); i++) out = (out * (BigInt(n) + 1n - i)) / i; return out }
  const n = rows + cols - 3, k = rows - 1
  return Number(((over(n, k) * over(n, k - 1)) / BigInt(n)) % BigInt(M))
}
export default {
  level: 'very hard',
  sections: ['number-theory', 'matrices'],
  call: {
    name: 'countPairs',
    takes: { garden: { type: 'string[]', label: 'Rows of the garden', least: 2, upTo: 1500, most: 5 } },
    gives: 'int',
    valid({ garden }) {
      const cols = garden[0].length
      if (cols < 2 || cols > 1500 || garden.some((row) => row.length !== cols)) return 'All rows need the same length, 2 to 1,500 fields.'
      if (garden.some((row) => /[^.#]/.test(row))) return 'Only dots and # are allowed: free fields and trees.'
      if (garden[0][0] === '#' || garden.at(-1)[cols - 1] === '#') return 'The tap and the pond need a free field.'
    },
  },
  examples: [
    { in: { garden: ['.....', '.#...', '.....', '.#...'] }, out: 8, why: 'The lower pipe has to pass under the first tree and can go down in two columns behind it. One choice leaves 5 ways for the upper pipe, the other one 3.' },
    { in: { garden: ['...', '..#', '#..', '...'] }, out: 0, why: 'Between the two trees there is only one way through, over the two fields in the middle. Both pipes would need them.' },
    { in: { garden: ['....', '....'] }, out: 1, why: 'One pipe keeps to the upper row until the end, the other one goes down at once.' },
  ],
  hidden: [
    { name: 'The smallest garden', in: { garden: ['..', '..'] }, breaks: 'Counting the same two pipes twice, once with each of them above. They are alike, so there is 1 way.', catches: ['Counts each pair twice'] },
    { name: 'A tree beside the tap', in: { garden: ['.#..', '....', '....'] }, breaks: 'Starting a count with 1 and not looking at the field. The upper pipe cannot even leave the tap.', catches: ['Starts on a tree beside the tap', 'Any two different ways'] },
    { name: 'A tree below the tap', in: { garden: ['....', '#...', '....', '....'] }, breaks: 'Looking at the tree on one side of the tap only. Here it stands on the first field of the lower pipe.', catches: ['Starts on a tree beside the tap'] },
    { name: 'A tree beside the pond', in: { garden: ['....', '....', '..#.'] }, breaks: 'Counting pairs that are only different somewhere. Both pipes have to come to the pond from above, over the same field.', catches: ['Any two different ways'] },
    { name: 'One gap in a hedge', in: { garden: ['.....', '.....', '##.##', '.....', '.....'] }, breaks: 'Multiplying the numbers of the two pipes without taking anything away. Both have to go through the one gap, so nothing is left.', catches: ['Takes nothing away', 'Takes a pair away for each shared field'] },
    { name: 'Long stretches together', in: { garden: ['.....', '.....', '.....'] }, breaks: 'Taking away one pair for every field where two pipes can meet. Who shares three fields is taken away three times.', catches: ['Takes a pair away for each shared field'] },
    { name: 'Higher than wide', in: { garden: ['...', '...', '.#.', '...', '#..', '...'] }, breaks: 'Mixing up rows and columns. The garden has 6 rows with 3 fields each.' },
    { name: 'Below zero', in: { garden: Array(10).fill('..........') }, breaks: 'Giving back a negative number. After taking remainders the larger product can be the smaller one.', catches: ['Can go below 0'] },
    { name: 'A garden of middle size', size: 110, make: 'random', breaks: 'Listing all ways of a pipe to compare them in pairs. There are more than 10⁵⁰ of them already.', catches: ['Takes nothing away'] },
    { name: 'Largest size, by chance', size: 1500, make: 'random', breaks: 'A table that knows where both pipes are. On each of 3,000 slanting lines it has more than a million pairs of rows.', catches: ['both-at-once', 'Takes nothing away', 'Any two different ways'] },
    { name: 'Largest size, no tree at all', size: 1500, make: (r, n) => ({ garden: Array(n).fill('.'.repeat(n)) }), want: ({ garden }) => narayana(garden.length, garden[0].length), breaks: 'Products in 32 bits, or a remainder below zero. The product that is taken away leaves the larger remainder here.', catches: ['both-at-once', 'Can go below 0', 'Counts each pair twice'] },
    { name: 'Largest size, one gap in a hedge', size: 1500, make: (r, n) => { const gap = r.int(2, n - 3), at = n >> 1; return { garden: upTo(n).map((i) => (i === at ? '#'.repeat(gap) + '.' + '#'.repeat(n - 1 - gap) : '.'.repeat(n))) } }, want: () => 0, breaks: 'Any mistake in what is taken away. Both products are equal here, and nothing may be left.', catches: ['both-at-once', 'Takes nothing away'] },
    { name: 'Largest size, a tree beside the tap', size: 1500, make: (r, n) => ({ garden: upTo(n).map((i) => (i ? '.' : '.#') + '.'.repeat(n - (i ? 1 : 2))) }), want: () => 0, breaks: 'A pipe that grows out of a tree. Of 2,250,000 fields a single one is not free, and it is the one the upper pipe needs first.', catches: ['both-at-once', 'Starts on a tree beside the tap', 'Any two different ways'] },
    { name: 'Largest size, two long rows', size: 1500, make: (r, n) => ({ garden: ['.'.repeat(n), '.'.repeat(n)] }), want: () => 1, breaks: 'Counting every column in which the upper pipe can come down. It has to wait for the last one.', catches: ['Any two different ways'] },
    { name: 'Nearly the largest, one column less', size: 1500, make: (r, n) => ({ garden: Array(n).fill('.'.repeat(n - 1)) }), want: ({ garden }) => narayana(garden.length, garden[0].length), breaks: 'A table with as many columns as rows. Here there is one column less, and the fields beside the pond lie elsewhere.', catches: ['both-at-once', 'Can go below 0'] },
  ],
  random(r, n) {
    const rows = n ?? r.int(2, 5), cols = n ?? r.int(2, 6), part = n ? 0.06 : r.pick([0, 0.1, 0.2])
    const free = (i, k) => i + k === 0 || i + k === rows + cols - 2 || (n && (i + k === 1 || i + k === rows + cols - 3))
    return { garden: r.list(rows, (i) => r.list(cols, (k) => (!free(i, k) && r.chance(part) ? '#' : '.')).join('')) }
  },
  approaches: [{ code: { js: `
function countPairs(garden) {
  const rows = garden.length, cols = garden[0].length;
  function waysFrom(r0, c0) {
    const ways = new Array(cols).fill(0);
    ways[c0] = 1;
    let above = 0;
    for (let r = r0; r < rows; r++) {
      let run = 0;
      for (let c = 0; c < cols; c++) {
        run = garden[r][c] === '#' ? 0 : (run + ways[c]) % 1000003;   //@ count
        ways[c] = run;
      }
      if (r === rows - 2) above = run;
    }
    return [above, ways[cols - 2]];
  }
  const upper = waysFrom(0, 1);                            //@ upper
  const lower = waysFrom(1, 0);                            //@ lower
  const left = (upper[0] * lower[1] - upper[1] * lower[0]) % 1000003;
  return (left + 1000003) % 1000003;                       //@ end
}
` } }],
}
