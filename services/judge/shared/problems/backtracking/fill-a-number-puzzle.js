// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const spot = (r, c) => `row ${r}, column ${c}`
const boxOf = (size, r, c) => size * Math.floor(r / size) + Math.floor(c / size)
const read = (board) => board.map((row) => [...row].map((x) => (x === '.' ? 0 : Number(x))))
const write = (cells) => cells.map((row) => row.map((x) => x || '.').join(''))
const emptyOf = (cells) => cells.flatMap((row, r) => row.flatMap((x, c) => (x ? [] : [[r, c]])))
const seenBy = (cells, r, c, digit) => {
  const n = cells.length, size = Math.sqrt(n), top = r - (r % size), left = c - (c % size)
  if (cells[r].includes(digit)) return 'row'
  if (cells.some((row) => row[c] === digit)) return 'column'
  return range(0, n).some((i) => cells[top + Math.floor(i / size)][left + (i % size)] === digit) ? 'box' : ''
}
function solve(start, tries = 20000) {
  const cells = start.map((row) => [...row]), n = cells.length, size = Math.sqrt(n), empty = emptyOf(cells)
  const rows = Array(n).fill(0), cols = Array(n).fill(0), boxes = Array(n).fill(0)
  const flip = (r, c, bit) => { rows[r] ^= bit; cols[c] ^= bit; boxes[boxOf(size, r, c)] ^= bit }
  cells.forEach((row, r) => row.forEach((x, c) => x && flip(r, c, 1 << x)))
  let ways = 0, first = null
  const go = () => {
    let best = null
    for (const [r, c] of empty) if (!cells[r][c]) {
      const taken = rows[r] | cols[c] | boxes[boxOf(size, r, c)]
      let left = n
      for (let bits = taken; bits; bits &= bits - 1) left--
      if (!best || left < best.left) best = { r, c, left, taken }
    }
    if (!best) { ways++; first ??= cells.map((row) => [...row]); return }
    const { r, c, taken } = best
    for (let d = 1; d <= n; d++) if (!(taken >> d & 1) && ways < 2 && tries-- > 0) { cells[r][c] = d; flip(r, c, 1 << d); go(); cells[r][c] = 0; flip(r, c, 1 << d) }
  }
  go()
  return { ways, first, late: tries <= 0 }
}
function mixed(r, cells) {
  const n = cells.length, size = Math.sqrt(n), digits = [0, ...r.shuffle(range(1, n + 1))]
  const order = () => r.shuffle(range(0, size)).flatMap((k) => r.shuffle(range(k * size, k * size + size)))
  const rows = order(), cols = order()
  return rows.map((y) => cols.map((x) => digits[cells[y][x]]))
}
function small(r, holes) {
  const cells = mixed(r, read(r.pick([['1234', '3412', '2143', '4321'], ['1234', '3412', '2341', '4123']])))
  for (const at of r.shuffle(range(0, 16))) {
    if (emptyOf(cells).length === holes) break
    const y = at >> 2, x = at & 3, digit = cells[y][x]
    cells[y][x] = 0
    if (solve(cells).ways > 1) cells[y][x] = digit
  }
  return write(cells)
}
const HARD = ['.4.2.5...', '..8.9.4..', '..7...58.', '...1.286.', '6........', '.8236...9', '.5...1...', '........3', '..4.3.29.']
function large(r, holes) {
  const cells = mixed(r, read(HARD)), full = solve(cells).first
  for (const [y, x] of r.shuffle(emptyOf(cells)).slice(holes)) cells[y][x] = full[y][x]
  return write(cells)
}
export default {
  level: 'hard',
  sections: ['matrices'],
  call: {
    name: 'fillPuzzle',
    takes: { board: { type: 'string[]', label: 'Rows of the board', least: 4, upTo: 9, most: 4 } },
    gives: 'string[]',
    valid({ board }) {
      const n = board.length
      if (n !== 4 && n !== 9) return 'Rows of the board: 4 or 9 rows are needed.'
      if (board.some((row) => !(n === 4 ? /^[1-4.]{4}$/ : /^[1-9.]{9}$/).test(row))) return `Rows of the board: each row needs ${n} signs, digits from 1 to ${n} or dots.`
      const cells = read(board)
      for (const r of range(0, n)) for (const c of range(0, n)) {
        const digit = cells[r][c]
        if (!digit) continue
        cells[r][c] = 0
        const where = seenBy(cells, r, c, digit)
        cells[r][c] = digit
        if (where) return `Rows of the board: the ${digit} at ${spot(r, c)} is in its ${where} twice.`
      }
      const { ways, late } = solve(cells)
      if (ways > 1) return 'Rows of the board: this puzzle has more than one solution. Give a few more digits.'
      if (!ways) return late ? 'Rows of the board: it takes too long to check this puzzle.' : 'Rows of the board: this puzzle has no solution.'
    },
  },
  examples: [
    { in: { board: ['4...', '..43', '.421', '2..4'] }, out: ['4312', '1243', '3421', '2134'], why: 'At row 0, column 1 the digits 1, 2 and 3 all seem to fit. Only the 3 leads to a full board.' },
    { in: { board: ['1..4', '.413', '4...', '..42'] }, out: ['1324', '2413', '4231', '3142'], why: 'Eight cells are empty here too. Each of the four boxes ends up with 1, 2, 3 and 4.' },
    { in: { board: ['4123', '32.4', '2341', '1432'] }, out: ['4123', '3214', '2341', '1432'], why: 'Only one cell is empty. Its row holds 2, 3 and 4, so it gets the 1.' },
  ],
  hidden: [
    { name: 'Nothing is empty', in: { board: ['1234', '3412', '2143', '4321'] }, breaks: 'Code that gives back nothing when there is no empty field to begin with.' },
    { name: 'Row 0 is empty', in: { board: ['....', '1423', '..3.', '.314'] }, breaks: 'Code that takes the first digit that fits and never goes back.', catches: ['Takes the first digit that fits and never goes back', 'Tests rows and columns, but not the boxes', 'Goes back without emptying the cell'] },
    { name: 'Two wrong tries before the right one', in: { board: ['4.3.', '1324', '....', '.4.3'] }, breaks: 'Code that tests rows and columns, but not the boxes.', catches: ['Takes the first digit that fits and never goes back', 'Tests rows and columns, but not the boxes', 'Goes back without emptying the cell'] },
    { name: 'A wrong digit in the first cell', in: { board: ['.1..', '2314', '....', '.423'] }, breaks: 'Code that goes back without emptying the cell.', catches: ['Takes the first digit that fits and never goes back', 'Tests rows and columns, but not the boxes', 'Goes back without emptying the cell'] },
    { name: 'A large board, three cells empty', in: { board: ['534678912', '672195348', '198342567', '8597.1423', '426853791', '713924.56', '961537284', '28741963.', '345286179'] }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'Random, size 55', size: 55, make: 'random', breaks: 'Ways that are right but too slow. “Fill everything, then check” runs out of time here.', catches: ['fill-then-check', 'Takes the first digit that fits and never goes back', 'Tests rows and columns, but not the boxes', 'Goes back without emptying the cell'] },
  ],
  random: (r, n) => ({ board: n ? large(r, n) : small(r, r.int(2, 7)) }),
  approaches: [{ code: { js: `
function fillPuzzle(board) {
  const n = board.length, size = Math.sqrt(n);
  const cells = board.map((row) => [...row]);
  const rows = Array(n).fill(0), cols = Array(n).fill(0), boxes = Array(n).fill(0);
  const empty = [];
  const boxOf = (r, c) => size * Math.floor(r / size) + Math.floor(c / size);

  function flip(r, c, digit) {
    rows[r] ^= 1 << digit;
    cols[c] ^= 1 << digit;
    boxes[boxOf(r, c)] ^= 1 << digit;
  }

  function solve() {
    let best = null, fewest = n + 1, used = 0;
    for (const [r, c] of empty) {
      if (cells[r][c] !== ".") continue;
      const taken = rows[r] | cols[c] | boxes[boxOf(r, c)];
      let left = 0;
      for (let digit = 1; digit <= n; digit++) if (!(taken >> digit & 1)) left++;
      if (left < fewest) { best = [r, c]; fewest = left; used = taken; }   //@ pick
    }
    if (best === null) return true;                       //@ done
    const [r, c] = best;
    for (let digit = 1; digit <= n; digit++) {
      if (used >> digit & 1) continue;
      cells[r][c] = String(digit);                        //@ write
      flip(r, c, digit);
      if (solve()) return true;
      cells[r][c] = ".";
      flip(r, c, digit);
    }
    return false;
  }

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (cells[r][c] === ".") empty.push([r, c]);
      else flip(r, c, Number(cells[r][c]));               //@ start
    }
  }
  solve();
  return cells.map((row) => row.join(""));
}
` } }],
}
