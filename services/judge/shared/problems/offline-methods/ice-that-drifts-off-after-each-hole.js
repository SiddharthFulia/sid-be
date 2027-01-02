// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const where = ([r, c]) => `row ${r}, column ${c}`
const SIDES = [[-1, 0], [1, 0], [0, -1], [0, 1]]
const iceOf = (ice) => ice.map((row) => [...row].map((x) => x === '#'))
function reach(there, start) {
  const seen = there.map((row) => row.map(() => false)), way = start.filter(([r, c]) => there[r]?.[c])
  for (const [r, c] of way) seen[r][c] = true
  for (const [r, c] of way) for (const [dr, dc] of SIDES) if (there[r + dr]?.[c + dc] && !seen[r + dr][c + dc]) { seen[r + dr][c + dc] = true; way.push([r + dr, c + dc]) }
  return way
}
const heldOf = (there) => reach(there, range(0, there.length).flatMap((r) => [...new Set([0, there[0].length - 1])].map((c) => [r, c])))
function settled(rows) { const there = iceOf(rows), held = new Set(heldOf(there).map(String)); return rows.map((row, r) => [...row].map((_, c) => (held.has(`${r},${c}`) ? '#' : '.')).join('')) }
function settledFast(rows) {
  const there = iceOf(rows), cols = there[0].length, held = there.map(() => new Array(cols).fill(false)), way = []
  for (let r = 0; r < there.length; r++) for (const c of [0, cols - 1]) if (there[r][c] && !held[r][c]) { held[r][c] = true; way.push(r * cols + c) }
  for (let k = 0; k < way.length; k++) { const r = Math.floor(way[k] / cols), c = way[k] % cols; for (const [dr, dc] of SIDES) { const a = r + dr, b = c + dc; if (there[a]?.[b] && !held[a][b]) { held[a][b] = true; way.push(a * cols + b) } } }
  return held.map((row) => row.map((is) => (is ? '#' : '.')).join(''))
}
const sideFor = (n) => Math.max(6, Math.floor(Math.sqrt(2.5 * n)))
function snake(r, n) {
  const side = sideFor(n), last = side - 2, cells = range(0, side).map(() => Array(side).fill('.')), twigs = []
  cells[0][0] = '#'
  for (let row = 0; row < side; row += 3) {
    for (let c = 1; c <= last; c++) cells[row][c] = '#'
    if (row + 1 < side) for (let c = 3; c <= side - 4; c += 2) { cells[row + 1][c] = '#'; twigs.push([row + 1, c]) }
    if (row + 3 < side) for (const d of [1, 2]) cells[row + d][row % 2 ? 1 : last] = '#'
  }
  return { ice: cells.map((row) => row.join('')), holes: [...r.shuffle(twigs).slice(0, n - 1), [0, 1]] }
}
export default {
  level: 'hard',
  sections: ['matrices', 'graph-search'],
  call: {
    name: 'driftedOff',
    takes: {
      ice: { type: 'string[]', label: 'Rows of the map', least: 1, upTo: 500, most: 6 },
      holes: { type: 'int[][]', label: 'Holes: [row, column]', min: 0, max: 499, least: 1, upTo: 100000, most: 6 },
    },
    gives: 'int[]',
    valid({ ice, holes }) {
      const cols = ice[0].length
      if (!cols || cols > 500) return 'Ice: each row has 1 to 500 cells.'
      if (ice.some((row) => row.length !== cols)) return 'Ice: all rows need the same length.'
      if (ice.some((row) => /[^#.]/.test(row))) return 'Ice: use only # for ice and . for water.'
      if (holes.some((h) => h.length !== 2)) return 'Holes: each one needs a row and a column, such as [0, 2].'
      const far = holes.find(([r, c]) => r >= ice.length || c >= cols)
      if (far) return `Holes: there is no ${where(far)}. Both are counted from 0.`
      const held = settledFast(ice), loose = held.findIndex((row, r) => row !== ice[r])
      if (loose >= 0) return `Ice: in row ${loose} there is ice that no bank holds from the start.`
    },
  },
  examples: [
    { in: { ice: ['#.#.##', '..##..', '#.####', '#.#.#.'], holes: [[2, 3], [1, 4], [3, 2], [0, 5]] }, out: [5, 0, 0, 1], why: 'The cell in row 2, column 3 was the only hold of the five cells to the left of it and above it. They drift off. The next hole meets water, and at the third place the ice has gone already. The last hole sets one cell at the right bank adrift.' },
    { in: { ice: ['###'], holes: [[0, 1], [0, 0]] }, out: [0, 0], why: 'After the first hole each bank still holds one cell. The second hole takes away the cell at the left bank, and nothing hung on it.' },
  ],
  hidden: [
    { name: 'One cell, one hole', in: { ice: ['#'], holes: [[0, 0]] }, breaks: 'Counting the drilled cell. It is gone, but it has not drifted off.', },
    { name: 'The same place twice', in: { ice: ['####.'], holes: [[0, 1], [0, 1]] }, breaks: 'Letting the ice come back at the last hole of a place instead of the first. It was the first hole that found ice and set two cells adrift.', catches: ['Gives the ice to the last hole at a place'] },
    { name: 'A hole in open water', in: { ice: ['##.##', '#....'], holes: [[0, 0], [0, 2], [1, 3]] }, breaks: 'Freezing a cell that was water from the start. Backwards it builds a bridge that never existed.', catches: ['Freezes water that was never ice'] },
    { name: 'A hole where the ice has gone', in: { ice: ['###..', '..#..', '..#..'], holes: [[0, 1], [2, 2], [1, 2]] }, breaks: 'Taking away one for the drilled cell although it joins no bank. The answer is 0 and not −1.', catches: ['Gives −1 for ice that was gone already', 'Counts again what has drifted off before'] },
    { name: 'Only the right bank holds', in: { ice: ['.####', '.#...'], holes: [[1, 1], [0, 3]] }, breaks: 'Forgetting one of the two banks. All of this ice hangs on the right one.', catches: ['Knows only the left bank'] },
    { name: 'Corner to corner', in: { ice: ['##...', '.###.', '...##'], holes: [[1, 1], [0, 0]] }, breaks: 'Letting ice hold at a corner. Only the four sides count, so the cell in row 0, column 1 drifts off.', catches: ['Lets ice hold at its corners'] },
    { name: 'A single column', in: { ice: ['#', '#', '#'], holes: [[1, 0], [0, 0], [1, 0]] }, breaks: 'Treating first and last column as two different ones. Here each cell lies at both banks, and nothing ever drifts off.' },
    { name: 'Everything hangs on one cell', size: 2000, make: (r, n) => { const side = Math.max(3, Math.floor(Math.sqrt(n))); return { ice: range(0, side).map((row) => (row ? `.${'#'.repeat(side - 2)}.` : `${'#'.repeat(side - 1)}.`)), holes: [[0, 0]] } }, breaks: 'Counting wrongly when a large field goes at once. One hole at the bank sends off all the rest.', catches: ['Counts the drilled cell with those that drift'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Searching the whole river again after each hole.', catches: ['search-from-the-banks', 'search-round-the-hole'] },
    { name: 'Largest size, a long snake of ice', size: 100000, make: snake, want: ({ ice, holes }) => [...Array(holes.length - 1).fill(0), ice.join('').split('#').length - 1 - (holes.length - 1) - 2], breaks: 'Searching round each hole until a bank is found. The only hold is at the far end of the snake.', catches: ['search-from-the-banks', 'search-round-the-hole'] },
  ],
  random(r, size) {
    if (size) { const side = sideFor(size); return { ice: settledFast(range(0, side).map(() => range(0, side).map(() => (r.chance(0.72) ? '#' : '.')).join(''))), holes: r.list(size, () => [r.int(0, side - 1), r.int(0, side - 1)]) } }
    const rows = r.int(1, 5), cols = r.int(1, 6), ice = settled(range(0, rows).map(() => range(0, cols).map(() => (r.chance(0.75) ? '#' : '.')).join('')))
    return { ice, holes: r.list(r.int(1, 6), () => [r.int(0, rows - 1), r.int(0, cols - 1)]) }
  },
  worst: (n) => ({ ice: range(0, Math.max(1, Math.floor(n / 50))).map(() => '#'.repeat(50)), holes: range(0, n).map((i) => [Math.floor((i * 7) / 50) % Math.max(1, Math.floor(n / 50)), (i * 7) % 50]) }),
  approaches: [{ code: { js: `
function driftedOff(ice, holes) {
  const cols = ice[0].length, wide = cols + 2, banks = 0;  //@ drill
  const there = new Array((ice.length + 2) * wide).fill(false);  //@ drill
  ice.forEach((row, r) => {                           //@ drill
    for (let c = 0; c < cols; c++) there[(r + 1) * wide + c + 1] = row[c] === '#';  //@ drill
  });
  const cells = holes.map(([r, c]) => {               //@ drill
    const at = (r + 1) * wide + c + 1, hit = there[at];  //@ drill
    there[at] = false;                                //@ drill
    return hit ? at : 0;                              //@ drill
  });
  const top = there.map((_, at) => at), size = there.map(() => 1);
  const find = (x) => {
    while (top[x] !== x) x = top[x] = top[top[x]];
    return x;
  };
  const join = (x, y) => {
    let a = find(x), b = find(y);
    if (a === b) return;
    if (size[a] > size[b]) [a, b] = [b, a];
    top[a] = b;
    size[b] += size[a];
  };
  const freeze = (at) => {
    for (const near of [at - wide, at - 1, at + 1, at + wide]) {
      if (there[near]) join(at, near);
    }
    if (at % wide === 1 || at % wide === cols) join(at, banks);
  };
  there.forEach((is, at) => {                         //@ freeze
    if (is) freeze(at);                               //@ freeze
  });
  const answers = new Array(holes.length).fill(0);
  for (let k = holes.length - 1; k >= 0; k--) {
    if (cells[k] === 0) continue;                     //@ water
    const before = size[find(banks)];                 //@ again
    there[cells[k]] = true;                           //@ again
    freeze(cells[k]);                                 //@ again
    answers[k] = Math.max(0, size[find(banks)] - before - 1);  //@ note
  }
  return answers;                                     //@ end
}
` } }],
}
