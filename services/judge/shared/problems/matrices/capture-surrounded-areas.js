// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'nextMorning',
    takes: { sea: { type: 'string[]', label: 'Rows of the map', least: 1, upTo: 300, most: 7 } },
    gives: 'string[]',
    valid({ sea }) {
      if (!sea[0].length || sea.some((row) => row.length !== sea[0].length)) return 'Map: all rows need the same number of cells, at least one.'
      if (sea[0].length > 300) return 'Map: at most 300 cells in a row.'
      if (sea.some((row) => /[^#.]/.test(row))) return 'Map: use # for ice and . for water.'
    },
  },
  examples: [
    { in: { sea: ['###.##', '#..##.', '##.#..', '#.####', '#.##.#'] }, out: ['###.##', '#####.', '####..', '#.####', '#.##.#'], why: 'Only the patch of three cells in the upper left half has no cell at the edge. The narrow one below it reaches the lower edge, so it stays open although its upper cell has ice on three sides.' },
    { in: { sea: ['#####', '#..#.', '##...', '#####'] }, out: ['#####', '#..#.', '##...', '#####'], why: 'A channel with bends leads from the water on the left to the edge on the right. Nothing freezes.' },
    { in: { sea: ['####', '#.##', '##.#', '####'] }, out: ['####', '####', '####', '####'], why: 'Two patches of one cell each, both closed all around.' },
  ],
  cases: [
    { name: 'One cell of water', in: { sea: ['.'] } },
    { name: 'One closed hole', in: { sea: ['###', '#.#', '###'] } },
    { name: 'All water', in: { sea: ['....', '....', '....'] } },
    { name: 'All ice', in: { sea: ['###', '###'] } },
    { name: 'Two rows only', in: { sea: ['#.##', '##.#'] } },
    { name: 'A large closed lake', in: { sea: ['######', '#....#', '#.##.#', '#....#', '######'] } },
    { name: 'A lake with one outlet', in: { sea: ['######', '#....#', '#.##.#', '#....#', '##.###'] } },
    { name: 'A spiral that leads outside', in: { sea: ['#######', '#.....#', '#.###.#', '#.#...#', '#.#####', '#......'] } },
    { name: 'An outlet in the upper right corner', in: { sea: ['####.', '#.#..', '#...#', '#####'] } },
    { name: 'Lake in a ring of water', in: { sea: ['.....', '.###.', '.#.#.', '.###.', '.....'] } },
  ],
  large: [80, 300],
  random(r, n) {
    const rows = n ?? r.int(3, 6), cols = n ?? r.int(3, 6), ice = r.pick([0.45, 0.55, 0.65])
    return { sea: r.list(rows, () => r.list(cols, () => (r.chance(ice) ? '#' : '.')).join('')) }
  },
  worst: (n) => ({ sea: range(0, n).map((r) => (r === 0 || r > n / 2 ? '#'.repeat(n) : '#' + '.'.repeat(n / 2) + '#'.repeat(n / 2 - 1))) }),
  approaches: [{ code: { js: `
function nextMorning(sea) {
  const rows = sea.length, cols = sea[0].length;
  const isOpen = sea.map(() => Array(cols).fill(false));
  const waiting = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const atEdge = r === 0 || r === rows - 1 || c === 0 || c === cols - 1;
      if (atEdge && sea[r][c] === ".") {                //@ edge
        isOpen[r][c] = true;                            //@ edge
        waiting.push([r, c]);                           //@ edge
      }
    }
  }

  while (waiting.length > 0) {
    const [r, c] = waiting.pop();                       //@ take
    for (const [y, x] of [[r - 1, c], [r, c + 1], [r + 1, c], [r, c - 1]]) {
      if (y < 0 || y === rows || x < 0 || x === cols) continue;
      if (sea[y][x] === "." && !isOpen[y][x]) {
        isOpen[y][x] = true;                            //@ mark
        waiting.push([y, x]);                           //@ mark
      }
    }
  }

  return isOpen.map((row) => {                          //@ done
    return row.map((open) => (open ? "." : "#")).join("");   //@ freeze
  });
}
` } }],
}
