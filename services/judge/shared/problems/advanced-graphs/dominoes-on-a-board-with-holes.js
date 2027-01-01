// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
export default {
  level: 'hard',
  sections: ['dp-grids', 'dp-advanced'],
  call: {
    name: 'mostLoungers',
    takes: { roof: { type: 'string[]', label: 'Rows of the roof', least: 1, upTo: 300, most: 5 } },
    gives: 'int',
    valid({ roof }) {
      if (!roof[0].length || roof.some((row) => row.length !== roof[0].length)) return 'Roof: all rows need the same number of squares, at least one.'
      if (roof[0].length > 8) return 'Roof: at most 8 squares in a row.'
      if (roof.some((row) => /[^#.]/.test(row))) return 'Roof: use . for a free square and # for a chimney.'
    },
  },
  examples: [
    { in: { roof: ['.....', '.##.#', '#....', '##.##'] }, out: 5, why: 'There are 12 free squares, but no six loungers. The three squares (0, 4), (1, 3) and (2, 4) have only two free neighbours in all, so one of the three stays empty.' },
    { in: { roof: ['..#.', '.#..'] }, out: 2, why: 'Three squares on the left and three on the right: one lounger each. The two that are left over only touch at a corner or not at all.' },
    { in: { roof: ['....', '.##.', '....'] }, out: 5, why: 'One after the other all the way round the chimneys. Every square is used.' },
  ],
  cases: [
    { name: 'A single square', in: { roof: ['.'] } },
    { name: 'Nothing but chimneys', in: { roof: ['##', '##'] } },
    { name: 'One row', in: { roof: ['.....'] } },
    { name: 'One square wide', in: { roof: ['.', '.', '#', '.', '.', '.'] } },
    { name: 'No chimney at all', in: { roof: ['.....', '.....', '.....', '.....'] } },
    { name: 'Two opposite corners are missing', in: { roof: ['#...', '....', '....', '...#'] } },
    { name: 'A comb', in: { roof: ['.....', '.#.#.', '.#.#.'] } },
    { name: 'Everybody has to move', in: { roof: ['......', '.####.', '.#....', '.#.###'] } },
    { name: 'Down first is not better', in: { roof: ['.#..', '....', '.#.#'] } },
    { name: 'Two moves, one after the other', in: { roof: ['#..', '##.', '...', '..#'] } },
  ],
  large: [120, 300],
  random(r, n) {
    const rows = n ?? r.int(1, 4), cols = n ? 8 : r.int(1, 6), room = r.pick([0.6, 0.72, 0.85])
    return { roof: r.list(rows, () => r.list(cols, () => (r.chance(room) ? '.' : '#')).join('')) }
  },
  worst: (n) => ({ roof: upTo(n).map((r) => (r % 4 === 0 ? '........' : r % 4 === 1 ? '.#.##.#.' : r % 4 === 2 ? '...#....' : '#.##.#.#')) }),
  approaches: [{ code: { js: `
function mostLoungers(roof) {
  const wide = roof[0].length;
  const free = [...roof.join('')].map((c) => c === '.');
  const beside = (i) => {
    const right = (i + 1) % wide ? i + 1 : -1, left = i % wide ? i - 1 : -1;
    return [right, i + wide, left, i - wide].filter((j) => free[j]);
  };
  const other = Array(free.length).fill(-1);   //@ begin

  function place(start) {
    const came = new Map(), line = [start];
    for (const a of line) {
      for (let b of beside(a)) {
        if (came.has(b)) continue;
        came.set(b, a);                        //@ ask look
        if (other[b] >= 0) {
          line.push(other[b]);                 //@ ask
          continue;
        }
        while (b >= 0) {                       // b is free: all on this way move by one
          const mine = came.get(b), before = other[mine];
          other[mine] = b;                     //@ shift
          other[b] = mine;                     //@ shift
          b = before;
        }
        return true;
      }
    }
    return false;
  }

  let count = 0;
  for (let i = 0; i < free.length; i++) {
    const plain = (Math.floor(i / wide) + (i % wide)) % 2 === 0;
    if (free[i] && plain && place(i)) count++;
  }
  return count;                                //@ end
}
` } }],
}
