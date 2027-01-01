// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['graph-search', 'matrices'],
  call: {
    name: 'fewestWalls',
    takes: { cheese: { type: 'string[]', label: 'Rows of the cheese', least: 1, upTo: 300, most: 7 } },
    gives: 'int',
    valid({ cheese }) {
      if (!cheese[0].length || cheese.some((row) => row.length !== cheese[0].length)) return 'Cheese: all rows need the same number of cells, at least one.'
      if (cheese[0].length > 300) return 'Cheese: at most 300 cells in a row.'
      if (cheese.some((row) => /[^#.]/.test(row))) return 'Cheese: use # for a wall and . for a hole.'
      if (cheese[0][0] !== '.' || cheese.at(-1).at(-1) !== '.') return 'Cheese: the first and the last cell have to be holes.'
    },
  },
  examples: [
    { in: { cheese: ['.##..##', '.##....', '.#.####', '...###.', '######.'] }, out: 2, why: 'Down and around to the hole in row 2, column 2. From there up through one wall, then to the right, and down through a second one.' },
    { in: { cheese: ['...', '##.', '...', '.##', '...'] }, out: 0, why: 'The holes are joined all the way. The mouse walks a long detour and eats nothing.' },
    { in: { cheese: ['.##', '###', '##.'] }, out: 3, why: 'No holes on the way. The shortest tunnel goes through three walls.' },
  ],
  cases: [
    { name: 'One cell', in: { cheese: ['.'] } },
    { name: 'One row', in: { cheese: ['.#.##.'] } },
    { name: 'One column', in: { cheese: ['.', '#', '.', '#', '.'] } },
    { name: 'No walls', in: { cheese: ['....', '....', '....'] } },
    { name: 'Solid cheese', in: { cheese: ['.###', '####', '###.'] } },
    { name: 'Down, up and down again', in: { cheese: ['.#...', '.#.#.', '...#.'] } },
    { name: 'A thin wall behind a detour', in: { cheese: ['.##.', '.##.', '..#.', '.##.', '....'] } },
    { name: 'One thick wall', in: { cheese: ['..###..', '..###..', '..###..'] } },
    { name: 'Back to the left', in: { cheese: ['....', '###.', '.#..', '.###', '..#.'] } },
    { name: 'Holes that touch at corners', in: { cheese: ['.#.#', '#.#.', '.#.#', '#.#.'] } },
  ],
  large: [60, 300],
  random(r, n) {
    const rows = n ?? r.int(2, 4), cols = n ?? r.int(2, 5), much = r.pick(n ? [0.45, 0.6] : [0.4, 0.55])
    return { cheese: r.list(rows, (y) => r.list(cols, (x) => (y + x > 0 && y + x < rows + cols - 2 && r.chance(much) ? '#' : '.')).join('')) }
  },
  worst: (n) => ({ cheese: Array.from({ length: n }, (_, r) => (r % 2 ? '#'.repeat(n - 1) + (r === n - 1 ? '.' : '#') : '.'.repeat(n))) }),
  approaches: [{ code: { js: `
function fewestWalls(cheese) {
  const rows = cheese.length, cols = cheese[0].length;
  const seen = cheese.map(() => Array(cols).fill(false));
  seen[0][0] = true;
  let now = [[0, 0]];                             //@ begin
  for (let walls = 0; ; walls++) {                //@ eat
    const later = [];
    while (now.length > 0) {
      const [r, c] = now.pop();
      if (r === rows - 1 && c === cols - 1) return walls;   //@ goal
      for (const [y, x] of [[r - 1, c], [r, c + 1], [r + 1, c], [r, c - 1]]) {
        if (y < 0 || y === rows || x < 0 || x === cols || seen[y][x]) continue;
        seen[y][x] = true;
        if (cheese[y][x] === ".") now.push([y, x]);   //@ hole
        else later.push([y, x]);                  //@ wall
      }
    }
    now = later;                                  //@ eat
  }
}
` } }],
}
