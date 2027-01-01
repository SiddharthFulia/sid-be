// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const AROUND = [[-1, 0], [0, 1], [1, 0], [0, -1]]
const range = (n, from = 0) => Array.from({ length: n }, (_, i) => from + i)
const key = ([r, c]) => r * 1000 + c
const around = (map, [r, c]) => AROUND.map(([a, b]) => [r + a, c + b]).filter(([y, x]) => map[y]?.[x] !== undefined)
const allOf = (map) => map.flatMap((row, r) => [...row].map((_, c) => [r, c]))
const islandsOf = (map) => {
  const seen = new Set(), out = []
  for (const p of allOf(map)) {
    if (map[p[0]][p[1]] !== '#' || seen.has(key(p))) continue
    const one = [p]
    seen.add(key(p))
    for (const q of one) for (const n of around(map, q)) if (map[n[0]][n[1]] === '#' && !seen.has(key(n))) { seen.add(key(n)); one.push(n) }
    out.push(one)
  }
  return out
}
export default {
  level: 'medium',
  call: {
    name: 'bridgeLength',
    takes: { map: { type: 'string[]', label: 'Rows of the map', least: 1, upTo: 100, most: 7 } },
    gives: 'int',
    valid({ map }) {
      if (!map[0].length || map.some((row) => row.length !== map[0].length)) return 'Map: all rows need the same number of cells, at least one.'
      if (map[0].length > 100) return 'Map: at most 100 cells in a row.'
      if (map.some((row) => /[^#.]/.test(row))) return 'Map: use # for land and . for water.'
      const n = islandsOf(map).length
      if (n !== 2) return `Map: exactly two islands are needed, here ${n === 1 ? 'is 1' : `are ${n}`}.`
    },
  },
  examples: [
    { in: { map: ['##....', '###...', '#....#', '....##', '....#.'] }, out: 3, why: 'The bridge begins next to row 1, column 2 and needs three floats and one bend. Straight along row 2 it would take four.' },
    { in: { map: ['#.', '.#'] }, out: 1, why: 'The islands touch at a corner, but that does not join them. One float in a free corner does.' },
    { in: { map: ['#..#'] }, out: 2, why: 'In a single row there is only the straight way, over two cells of water.' },
  ],
  cases: [
    { name: 'One float in a row', in: { map: ['#.#'] } },
    { name: 'A single column', in: { map: ['#', '.', '.', '.', '#', '#'] } },
    { name: 'Far apart in two corners', in: { map: ['#....', '.....', '.....', '....#'] } },
    { name: 'One island around the other', in: { map: ['#######', '#.....#', '#.....#', '#..#..#', '#.....#', '#.....#', '#######'] } },
    { name: 'The long arm is close', in: { map: ['#######', '#......', '#......', '.....##'] } },
    { name: 'The closest arm points up', in: { map: ['#.....', '#.#.#.', '###...'] } },
    { name: 'Many bridges of the same length', in: { map: ['##..##', '##..##', '##..##'] } },
    { name: 'The first cell lies far away', in: { map: ['....#', '#...#', '#...#', '#.###'] } },
    { name: 'Hooks that reach into each other', in: { map: ['####...', '#......', '#..####', '#.....#', '......#'] } },
    { name: 'A step to the side is shorter', in: { map: ['##...', '##...', '...##', '...##'] } },
  ],
  large: [100],
  random(r, n) {
    const rows = n ?? r.int(1, 5), cols = n ?? r.int(3, 6), land = range(rows).map(() => Array(cols).fill('.')), a = [r.int(0, rows - 1), 0], b = [r.int(0, rows - 1), cols - 1]
    // two spots grow in turn, and neither takes a cell next to the other one
    const spots = [a, b].map((p, i) => ({ mark: 'AB'[i], cells: [p], size: n ? Math.floor((n * n) / 5) : r.int(1, Math.ceil((rows * cols) / 4)) }))
    spots.forEach((s) => { land[s.cells[0][0]][s.cells[0][1]] = s.mark })
    for (const s of spots) {
      for (let tries = 0; s.cells.length < s.size && tries < s.size * 12; tries++) {
        const [y, x] = r.pick(around(land, r.pick(s.cells)))
        if (land[y][x] !== '.' || around(land, [y, x]).some(([v, w]) => land[v][w] !== '.' && land[v][w] !== s.mark)) continue
        land[y][x] = s.mark
        s.cells.push([y, x])
      }
    }
    return { map: land.map((row) => row.join('').replace(/[AB]/g, '#')) }
  },
  worst: (n) => ({ map: range(n).map(() => range(n).map((c) => (c < Math.max(1, Math.floor(n / 3)) || c >= n - Math.max(1, Math.floor(n / 3)) ? '#' : '.')).join('')) }),
  approaches: [{ code: { js: `
function bridgeLength(map) {
  const rows = map.length, cols = map[0].length;
  const row = map.findIndex((line) => line.includes("#"));
  const col = map[row].indexOf("#");
  const floats = map.map(() => Array(cols).fill(-1));
  floats[row][col] = 0;                               //@ begin
  const cells = [[row, col]];                         //@ begin
  const around = (r, c) => [[r - 1, c], [r, c + 1], [r + 1, c], [r, c - 1]]
    .filter(([y, x]) => y >= 0 && y < rows && x >= 0 && x < cols && floats[y][x] < 0);

  for (const [r, c] of cells) {
    for (const [y, x] of around(r, c)) {
      if (map[y][x] !== "#") continue;
      floats[y][x] = 0;                               //@ mark
      cells.push([y, x]);                             //@ mark
    }
  }
  for (const [r, c] of cells) {
    for (const [y, x] of around(r, c)) {
      if (map[y][x] === "#") return floats[r][c];     //@ touch
      floats[y][x] = floats[r][c] + 1;                //@ spread
      cells.push([y, x]);
    }
  }
}
` } }],
}
