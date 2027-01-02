// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const BRACKETS = `
function closedCircuits(carpet) {
  const rows = carpet.length, cols = carpet[0].length;
  const free = (r, c) => carpet[r]?.[c] === '.';
  let last = 0, ways = new Map([[0, 1]]), found = 0;              //@ begin
  for (let i = 0; i < rows * cols; i++) if (free(Math.floor(i / cols), i % cols)) last = i;

  function partner(border, at, step) {
    const end = (border >> at) & 3;
    for (let depth = 1; depth; ) {
      at += step;
      const other = (border >> at) & 3;
      if (other) depth += other === end ? 1 : -1;
    }
    return 3 << at;
  }

  for (let row = 0; row < rows; row++) {
    ways = new Map([...ways].map(([border, n]) => [border << 2, n]));
    for (let col = 0; col < cols; col++) {
      const low = 2 * col, after = new Map();
      const down = free(row + 1, col), right = free(row, col + 1);
      for (const [border, n] of ways) {
        const left = (border >> low) & 3, up = (border >> (low + 2)) & 3;
        const put = (key) => after.set(key, (after.get(key) ?? 0) + n);
        let rest = border & ~(15 << low);
        if (!free(row, col)) {
          if (!left && !up) put(border);           //@ wall
        } else if (!left && !up) {
          if (down && right) put(rest | (9 << low));              //@ open
        } else if (!left || !up) {
          if (down) put(rest | ((left | up) << low));             //@ down
          if (right) put(rest | ((left | up) << (low + 2)));      //@ right
        } else if (left === 1 && up === 2) {
          if (row * cols + col === last && !rest) found += n;     //@ close
        } else {
          if (left === 1 && up === 1) rest ^= partner(border, low + 2, 2);
          if (left === 2 && up === 2) rest ^= partner(border, low, -2);
          put(rest);                               //@ join
        }
      }
      ways = after;
    }
  }
  return found;                                    //@ end
}
`
export default {
  level: 'very hard',
  sections: ['dp-grids', 'matrices'],
  call: {
    name: 'closedCircuits',
    takes: { carpet: { type: 'string[]', label: 'Rows of the carpet', least: 1, upTo: 10, most: 4 } },
    gives: 'long',
    valid({ carpet }) {
      if (!carpet[0].length || carpet.some((row) => row.length !== carpet[0].length)) return 'Carpet: all rows need the same number of tiles, at least one.'
      if (carpet[0].length > 10) return 'Carpet: at most 10 tiles in a row.'
      if (carpet.some((row) => /[^#.]/.test(row))) return 'Carpet: use . for a free tile and # for furniture.'
      if (!carpet.some((row) => row.includes('.'))) return 'Carpet: at least one tile has to be free.'
    },
  },
  examples: [
    { in: { carpet: ['.....', '.#...', '.#...', '.....'] }, out: 4, why: 'On the left the track has to go round the furniture. On the right there are four ways to fill the other tiles without a second circuit.' },
    { in: { carpet: ['...', '...', '...'] }, out: 0, why: 'Each step goes up, down or to the side. A closed walk needs as many steps back as forth, so the number of tiles must be even. Here it is 9.' },
    { in: { carpet: ['....', '....', '....'] }, out: 2, why: 'The track runs along the edge, and the two tiles in the middle are reached by a bulge from above or from below.' },
  ],
  hidden: [
    { name: 'Two free tiles', in: { carpet: ['..'] }, breaks: 'Going to the neighbour and straight back. That is no circuit.' },
    { name: 'A single free tile', in: { carpet: ['##', '#.'] }, breaks: 'A track that needs at least one neighbour.' },
    { name: 'The smallest circuit', in: { carpet: ['..', '..'] }, breaks: 'Counting the circuit twice, once for each direction.', catches: ['Counts both directions'] },
    { name: 'Two rings side by side', in: { carpet: ['..#..', '..#..'] }, breaks: 'Two separate circuits that use all tiles. One single circuit is not possible.', catches: ['Lets several circuits stand'] },
    { name: 'Furniture in the last corner', in: { carpet: ['....', '....', '...#', '...#'] }, breaks: 'Closing the circuit only in the last corner of the carpet. The last free tile is a different one here.', catches: ['Closes only in the last corner'] },
    { name: 'A last row full of furniture', in: { carpet: ['.....', '.....', '..#..', '..#..', '#####'] }, breaks: 'Waiting for the last row with the closing piece. Everything has to be done one row earlier.', catches: ['Closes only in the last corner', 'Lays track under the furniture'] },
    { name: 'Eight rows of four tiles', in: { carpet: ['....', '....', '....', '....', '....', '....', '....', '....'] }, breaks: 'Forgetting that the partner changes when two ends meet.', catches: ['Forgets to renew the partner'] },
    { name: 'A table in the middle', in: { carpet: ['......', '......', '..##..', '..##..', '......', '......'] }, breaks: 'Small circuits at the sides of the table.', catches: ['Lets several circuits stand', 'Lays track under the furniture'] },
    { name: 'Free but not even', size: 9, make: (r, n) => ({ carpet: Array(Math.min(n, 9)).fill('.........') }), want: () => 0, breaks: 'Trying all walks although no one can come back. 81 tiles are an odd number.', catches: ['walk-until-stuck'] },
    { name: 'Five by six, two chairs', size: 5, make: (r, n) => ({ carpet: Array.from({ length: Math.min(n, 10) }, (_, i) => (i === 2 ? '..#...' : i === 4 ? '.....#' : '......')) }), breaks: 'Partners that are not renewed when two ends meet. One chair stands in the last corner besides.', catches: ['Forgets to renew the partner', 'Lets several circuits stand', 'Closes only in the last corner'] },
    { name: 'The empty carpet', size: 10, make: (r, n) => ({ carpet: Array(Math.min(n, 10)).fill('..........') }), want: () => 467260456608, breaks: 'Laying each circuit. At a billion of them in a second this takes almost eight minutes.', catches: ['walk-until-stuck', 'Counts both directions', 'Lets several circuits stand'] },
    { name: 'Ten by ten with some furniture', size: 10, make: 'worst', breaks: 'Trying all walks. Two pieces of furniture hardly make them fewer.', catches: ['walk-until-stuck', 'Lays track under the furniture'] },
    { name: 'Long and narrow', size: 10, make: (r, n) => ({ carpet: Array(Math.min(n, 10)).fill('.....') }), breaks: 'Ten rows of five tiles. There are only 18,684 circuits, but far more walks that end somewhere.', catches: ['walk-until-stuck', 'Forgets to renew the partner'] },
    { name: 'Ten by ten, a corner cut off', size: 10, make: (r, n) => ({ carpet: Array.from({ length: Math.min(n, 10) }, (_, i) => '.'.repeat(Math.min(10, 18 - 2 * i > 10 ? 10 : 10 - 2 * Math.max(0, i - 7))).padEnd(10, '#')) }), breaks: 'Closing only in the last corner. Here the last row is much shorter than the first.', catches: ['walk-until-stuck', 'Closes only in the last corner'] },
  ],
  random(r, n = r.int(1, 4)) {
    const cols = r.int(1, 5), much = r.pick([0.8, 0.95, 1]), carpet = r.list(n, () => r.list(cols, () => (r.chance(much) ? '.' : '#')).join(''))
    return { carpet: carpet.some((row) => row.includes('.')) ? carpet : ['.'.repeat(cols)] }
  },
  worst: (n) => ({ carpet: Array.from({ length: Math.min(n, 10) }, (_, i) => (i === 3 || i === 6 ? '....#.....' : '..........')) }),
  approaches: [{ code: { js: BRACKETS } }],
}
