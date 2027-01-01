// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'countIslands',
    takes: { chart: { type: 'string[]', label: 'Rows of the chart', least: 1, upTo: 300, most: 7 } },
    gives: 'int',
    valid({ chart }) {
      if (!chart[0].length || chart.some((row) => row.length !== chart[0].length)) return 'Chart: all rows need the same number of cells, at least one.'
      if (chart[0].length > 300) return 'Chart: at most 300 cells in a row.'
      if (chart.some((row) => /[^#.]/.test(row))) return 'Chart: use # for land and . for water.'
    },
  },
  examples: [
    { in: { chart: ['#.#..', '#.#.#', '###..', '...##'] }, out: 3, why: 'The large one looks like a U, its two arms meet at the bottom. The two cells below it touch it only at a corner, so they are an island of their own. The third is a single cell on the right.' },
    { in: { chart: ['#.', '.#'] }, out: 2, why: 'The two cells share a corner, but no side.' },
    { in: { chart: ['...', '...'] }, out: 0, why: 'There is only water.' },
  ],
  cases: [
    { name: 'One cell of land', in: { chart: ['#'] } },
    { name: 'One cell of water', in: { chart: ['.'] } },
    { name: 'All land', in: { chart: ['####', '####', '####'] } },
    { name: 'Chequered', in: { chart: ['#.#.', '.#.#', '#.#.'] } },
    { name: 'A ring around a lake', in: { chart: ['#####', '#...#', '#.#.#', '#...#', '#####'] } },
    { name: 'A single row', in: { chart: ['##.#.##'] } },
    { name: 'A single column', in: { chart: ['#', '.', '#', '#'] } },
    { name: 'Land at the ends of two rows', in: { chart: ['..#', '#..', '..#'] } },
    { name: 'Two arms that touch along two cells', in: { chart: ['#.##', '####'] } },
    { name: 'A spiral', in: { chart: ['.###.', '...#.', '##.#.', '#..#.', '####.'] } },
  ],
  large: [100, 300],
  random(r, n) {
    const rows = n ?? r.int(1, 5), cols = n ?? r.int(1, 6), land = r.pick([0.45, 0.6, 0.75])
    return { chart: r.list(rows, () => r.list(cols, () => (r.chance(land) ? '#' : '.')).join('')) }
  },
  worst: (n) => ({ chart: Array.from({ length: n }, (_, r) => (r % 2 ? (r % 4 === 1 ? '.'.repeat(n - 1) + '#' : '#' + '.'.repeat(n - 1)) : '#'.repeat(n))) }),
  approaches: [{ code: { js: `
function countIslands(chart) {
  const rows = chart.length, cols = chart[0].length;
  const parent = Array.from({ length: rows * cols }, (_, i) => i);   //@ begin
  let islands = 0;                                           //@ begin

  function top(i) {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (chart[r][c] === ".") continue;
      islands++;                                             //@ land
      for (const [y, x] of [[r - 1, c], [r, c - 1]]) {       //@ look
        if (y < 0 || x < 0 || chart[y][x] === ".") continue;
        const a = top(y * cols + x), b = top(r * cols + c);  //@ look
        if (a !== b) {
          parent[b] = a;                                     //@ join
          islands--;                                         //@ join
        }
      }
    }
  }
  return islands;                                            //@ end
}
` } }],
}
