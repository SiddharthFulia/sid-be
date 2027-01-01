// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (n, from = 0) => Array.from({ length: n }, (_, i) => from + i)
const list = (words) => words.join(', ').replace(/, (?=[^,]*$)/, ' and ')
export default {
  level: 'hard',
  sections: ['graph-search'],
  call: {
    name: 'largestAfterFilling',
    takes: { lake: { type: 'string[]', label: 'Rows of the map', least: 1, upTo: 100, most: 6 } },
    gives: 'int',
    valid({ lake }) {
      if (!lake[0].length || lake.some((row) => row.length !== lake[0].length)) return 'Map: all rows need the same number of cells, at least one.'
      if (lake[0].length > 100) return 'Map: at most 100 cells in a row.'
      if (lake.some((row) => /[^#.]/.test(row))) return 'Map: use # for land and . for water.'
    },
  },
  examples: [
    { in: { lake: ['##.##', '.#..#', '#.#.#', '#.##.'] }, out: 9, why: 'In row 2, column 1 the new cell joins three islands with 3, 2 and 3 cells. Together with the new cell that makes 9. The largest island, with 4 cells, is not even among them.' },
    { in: { lake: ['###', '#.#', '###'] }, out: 9, why: 'The new cell closes the hole. The island around it lies on all four sides, but it has 8 cells and not 32.' },
    { in: { lake: ['##', '##'] }, out: 4, why: 'There is no water left to fill.' },
  ],
  cases: [
    { name: 'One cell of water', in: { lake: ['.'] } },
    { name: 'One cell of land', in: { lake: ['#'] } },
    { name: 'No land at all', in: { lake: ['...', '...'] } },
    { name: 'Land in every cell', in: { lake: ['####', '####', '####'] } },
    { name: 'Four islands around one cell', in: { lake: ['##.#', '#.##', '.#..', '###.'] } },
    { name: 'The same island on two sides', in: { lake: ['###...', '#.....', '###..#'] } },
    { name: 'Islands that touch only at corners', in: { lake: ['#.#.', '.#.#'] } },
    { name: 'A single row', in: { lake: ['##.#.###.#'] } },
    { name: 'The two largest lie too far apart', in: { lake: ['###...###', '#.....#..', '.........', '##.#.....'] } },
    { name: 'One corner is still free', in: { lake: ['###', '###', '##.'] } },
  ],
  large: [100],
  random(r, n) {
    const rows = n ?? r.int(1, 5), cols = n ?? r.int(1, 6), land = r.pick(n ? [0.5] : [0.4, 0.55, 0.7, 1])
    return { lake: r.list(rows, () => r.list(cols, () => (r.chance(land) ? '#' : '.')).join('')) }
  },
  worst: (n) => ({ lake: range(n).map((r) => range(n).map((c) => (r === 0 || c % 2 === 0 ? '#' : '.')).join('')) }),
  approaches: [{ code: { js: `
function largestAfterFilling(lake) {
  const rows = lake.length, cols = lake[0].length;
  const landAround = (r, c) => [[r - 1, c], [r, c + 1], [r + 1, c], [r, c - 1]]
    .filter(([y, x]) => y >= 0 && y < rows && lake[y][x] === "#");

  const name = lake.map(() => Array(cols).fill(0));   //@ begin
  const sizes = [0];                                  //@ begin
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (lake[row][col] === "." || name[row][col]) continue;
      const stack = [[row, col]];
      let size = 0;
      name[row][col] = sizes.length;
      while (stack.length > 0) {
        const [r, c] = stack.pop();
        size++;
        for (const [y, x] of landAround(r, c)) {
          if (name[y][x]) continue;
          name[y][x] = sizes.length;                  //@ name
          stack.push([y, x]);
        }
      }
      sizes.push(size);                               //@ size
    }
  }

  let best = 0;
  for (const size of sizes) best = Math.max(best, size);   //@ most
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (lake[r][c] === "#") continue;
      const met = new Set(landAround(r, c).map(([y, x]) => name[y][x]));   //@ ask
      let total = 1;
      for (const i of met) total += sizes[i];
      best = Math.max(best, total);                   //@ join
    }
  }
  return best;                                        //@ end
}
` } }],
}
