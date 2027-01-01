// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const cell = ([r, c]) => `row ${r}, column ${c}`
export default {
  level: 'medium',
  sections: ['matrices'],
  call: {
    name: 'fewestSteps',
    takes: {
      garden: { type: 'string[]', label: 'Rows of the garden', least: 1, upTo: 250, most: 6 },
      snail: { type: 'int[]', label: 'Snail (row, column)', min: 0, max: 249, least: 2, upTo: 2, most: 2 },
      lettuce: { type: 'int[]', label: 'Lettuce (row, column)', min: 0, max: 249, least: 2, upTo: 2, most: 2 },
    },
    gives: 'int',
    valid({ garden, snail, lettuce }) {
      if (!garden[0].length || garden.some((row) => row.length !== garden[0].length)) return 'Garden: all rows need the same number of cells, at least one.'
      if (garden[0].length > 250) return 'Garden: at most 250 cells in a row.'
      if (garden.some((row) => /[^#.]/.test(row))) return 'Garden: use # for a hedge and . for grass.'
      if (garden[snail[0]]?.[snail[1]] !== '.') return `Snail: there is no grass in ${cell(snail)}.`
      if (garden[lettuce[0]]?.[lettuce[1]] !== '.') return `Lettuce: there is no grass in ${cell(lettuce)}.`
    },
  },
  examples: [
    { in: { garden: ['...####', '....#..', '....#..', '.......', '.......', '.......'], snail: [2, 0], lettuce: [1, 6] }, out: 9, why: 'Straight ahead there is a hedge. The snail has to go one row down and later up again.' },
    { in: { garden: ['....#', '.##..', '...#.', '.#...'], snail: [1, 0], lettuce: [1, 3] }, out: 5, why: 'The lettuce is 3 cells to the right, behind a hedge. The way above it takes 5 steps, the one below 9.' },
    { in: { garden: ['.#.', '#..', '...'], snail: [0, 0], lettuce: [2, 2] }, out: -1, why: 'Two hedges shut the snail in. Between their corners there is no gap.' },
  ],
  cases: [
    { name: 'The snail sits on the lettuce', in: { garden: ['..', '#.'], snail: [1, 1], lettuce: [1, 1] } },
    { name: 'One row, to the left', in: { garden: ['.....'], snail: [0, 4], lettuce: [0, 0] } },
    { name: 'No hedges', in: { garden: ['.....', '.....', '.....', '.....'], snail: [3, 1], lettuce: [0, 4] } },
    { name: 'The lettuce is fenced in', in: { garden: ['....#.', '....##', '......'], snail: [1, 1], lettuce: [0, 5] } },
    { name: 'A hedge just before the lettuce', in: { garden: ['.....', '...#.'], snail: [0, 0], lettuce: [1, 4] } },
    { name: 'The lettuce behind a corner', in: { garden: ['...', '.#.', '..#', '..#', '..#'], snail: [4, 0], lettuce: [1, 2] } },
    { name: 'Two gaps, only one is short', in: { garden: ['....', '.#..', '..#.', '....'], snail: [3, 2], lettuce: [0, 2] } },
    { name: 'From right to left around hedges', in: { garden: ['.#...', '.#.#.', '.....'], snail: [1, 4], lettuce: [0, 0] } },
    { name: 'Past a long hedge', in: { garden: ['.....', '.###.', '.....', '.....'], snail: [3, 4], lettuce: [0, 1] } },
    { name: 'A pocket that is open at the back', in: { garden: ['.....', '.###.', '...#.', '.###.', '.....'], snail: [2, 2], lettuce: [2, 4] } },
  ],
  large: [60, 250],
  random(r, n) {
    const rows = n ?? r.int(3, 5), cols = n ?? r.int(3, 6), much = n ? 0.3 : 0.32
    const garden = r.list(rows, () => r.list(cols, () => (r.chance(much) ? '#' : '.')))
    const snail = [r.int(0, rows - 1), r.int(0, Math.min(cols - 1, n ? 8 : 2))], lettuce = [r.int(0, rows - 1), r.int(Math.max(0, cols - (n ? 8 : 2)), cols - 1)]
    for (const [y, x] of [snail, lettuce]) garden[y][x] = '.'
    return { garden: garden.map((row) => row.join('')), snail, lettuce }
  },
  worst: (n) => ({ garden: Array.from({ length: n }, (_, r) => (r % 2 === 0 ? '.'.repeat(n) : r % 4 === 1 ? '#'.repeat(n - 1) + '.' : '.' + '#'.repeat(n - 1))), snail: [0, 0], lettuce: [n - 2, (n - 2) % 4 === 1 ? n - 1 : (n - 2) % 4 === 3 ? 0 : n - 1] }),
  approaches: [{ code: { js: `
function fewestSteps(garden, snail, lettuce) {
  const rows = garden.length, cols = garden[0].length;
  const distance = (r, c) => Math.abs(r - lettuce[0]) + Math.abs(c - lettuce[1]);
  const taken = garden.map(() => Array(cols).fill(false));
  let now = [snail];                              //@ begin
  for (let away = 0; now.length > 0; away++) {    //@ allow
    const later = [];
    while (now.length > 0) {
      const [r, c] = now.pop();                   //@ take
      if (taken[r][c]) continue;
      taken[r][c] = true;
      const rest = distance(r, c);
      if (rest === 0) return distance(...snail) + 2 * away;   //@ goal
      for (const [y, x] of [[r - 1, c], [r, c + 1], [r + 1, c], [r, c - 1]]) {
        if (y < 0 || y === rows || x < 0 || x === cols) continue;
        if (garden[y][x] === "#" || taken[y][x]) continue;
        if (distance(y, x) < rest) now.push([y, x]);   //@ nearer
        else later.push([y, x]);                  //@ away
      }
    }
    now = later;                                  //@ allow
  }
  return -1;                                      //@ none
}
` } }],
}
