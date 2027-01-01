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
  hidden: [
    { name: 'A single square', in: { roof: ['.'] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'Nothing but chimneys', in: { roof: ['##', '##'] }, breaks: 'Code that fails when there is not a single free square to begin with.' },
    { name: 'One row', in: { roof: ['.....'] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'One square wide', in: { roof: ['.', '.', '#', '.', '.', '.'] }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'No chimney at all', in: { roof: ['.....', '.....', '.....', '.....'] }, breaks: '“And” where “or” is meant, or the other way round, in the one condition that matters here.' },
    { name: 'Two opposite corners are missing', in: { roof: ['#...', '....', '....', '...#'] }, breaks: 'Code that divides the number of free squares by two.', catches: ['Divides the number of free squares by two'] },
    { name: 'A comb', in: { roof: ['.....', '.#.#.', '.#.#.'] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Everybody has to move', in: { roof: ['......', '.####.', '.#....', '.#.###'] }, breaks: 'Code that puts a lounger wherever one fits, to the right first.', catches: ['Puts a lounger wherever one fits, to the right first', 'Fills all rows first and then the columns'] },
    { name: 'Down first is not better', in: { roof: ['.#..', '....', '.#.#'] }, breaks: 'Code that divides the number of free squares by two.', catches: ['Divides the number of free squares by two'] },
    { name: 'Two moves, one after the other', in: { roof: ['#..', '##.', '...', '..#'] }, breaks: '“And” where “or” is meant, or the other way round, in the one condition that matters here.' },
    { name: 'One square cut off at the end', in: { roof: ['...##.'] }, breaks: 'Code that counts both colours and takes the smaller number.', catches: ['Counts both colours and takes the smaller number', 'Divides the number of free squares by two'] },
    { name: 'Random, size 300', size: 300, make: 'random', breaks: 'Ways that are right but too slow. “Try all three possibilities for each square” runs out of time here.', catches: ['try-every-place', 'Puts a lounger wherever one fits, to the right first', 'Counts both colours and takes the smaller number', 'Divides the number of free squares by two', 'Fills all rows first and then the columns'] },
    { name: 'Hardest, size 300', size: 300, make: 'worst', breaks: 'Code that fills all rows first and then the columns.', catches: ['Fills all rows first and then the columns'] },
  ],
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
