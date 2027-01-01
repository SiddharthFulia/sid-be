// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (n, from = 0) => Array.from({ length: n }, (_, i) => from + i)
const list = (words) => words.join(', ').replace(/, (?=[^,]*$)/, ' and ')
export default {
  level: 'easy',
  sections: ['geometry'],
  call: {
    name: 'coastLength',
    takes: { map: { type: 'string[]', label: 'Rows of the map', least: 1, upTo: 300, most: 6 } },
    gives: 'int',
    valid({ map }) {
      if (!map[0].length || map.some((row) => row.length !== map[0].length)) return 'Map: all rows need the same number of cells, at least one.'
      if (map[0].length > 300) return 'Map: at most 300 cells in a row.'
      if (map.some((row) => /[^#.]/.test(row))) return 'Map: use # for land and . for water.'
    },
  },
  examples: [
    { in: { map: ['.##.', '#.##', '####'] }, out: 18, why: 'The outer coast has 14 sides: 3 on the left, 3 on the right, 4 at the top and 4 at the bottom. The lake in the middle adds 4 more.' },
    { in: { map: ['##', '##'] }, out: 8, why: 'Each of the four cells has two sides at the edge of the map. The sides between the cells are no coast.' },
    { in: { map: ['#.#'] }, out: 8, why: 'Two islands of one cell each. A single cell has a coast of 4.' },
  ],
  cases: [
    { name: 'One cell of land', in: { map: ['#'] } },
    { name: 'Only water', in: { map: ['...', '...'] } },
    { name: 'Only land', in: { map: ['###', '###', '###'] } },
    { name: 'Land away from the edge', in: { map: ['.....', '.##..', '.....'] } },
    { name: 'A lake of two cells', in: { map: ['####', '#..#', '####'] } },
    { name: 'A bay that is open at the top', in: { map: ['#.#', '#.#', '###'] } },
    { name: 'A single column', in: { map: ['#', '#', '.', '#'] } },
    { name: 'Touching at a corner only', in: { map: ['#.', '.#'] } },
    { name: 'A long narrow spit', in: { map: ['######', '#.....', '#.....'] } },
    { name: 'An island in a lake', in: { map: ['#####', '#...#', '#.#.#', '#...#', '#####'] } },
  ],
  large: [300],
  random(r, n) {
    const rows = n ?? r.int(1, 5), cols = n ?? r.int(1, 6), land = r.pick([0.4, 0.6, 0.85])
    return { map: r.list(rows, () => r.list(cols, () => (r.chance(land) ? '#' : '.')).join('')) }
  },
  worst: (n) => ({ map: range(n).map((r) => range(n).map((c) => ((r + c) % 2 ? '.' : '#')).join('')) }),
  approaches: [{ code: { js: `
function coastLength(map) {
  const rows = map.length, cols = map[0].length;
  let landings = 0;                                 //@ begin
  for (let r = 0; r < rows; r++) {
    let before = ".";
    for (let c = 0; c < cols; c++) {
      if (map[r][c] === "#" && before === ".") landings++;   //@ across land-across
      before = map[r][c];
    }
  }
  for (let c = 0; c < cols; c++) {
    let before = ".";
    for (let r = 0; r < rows; r++) {
      if (map[r][c] === "#" && before === ".") landings++;   //@ down land-down
      before = map[r][c];
    }
  }
  return 2 * landings;                              //@ end
}
` } }],
}
