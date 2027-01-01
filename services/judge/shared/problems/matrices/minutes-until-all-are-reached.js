// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'minutesUntilLit',
    takes: { yard: { type: 'string[]', label: 'Rows of the yard', least: 1, upTo: 150, most: 7 } },
    gives: 'int',
    valid({ yard }) {
      if (!yard[0].length || yard.some((row) => row.length !== yard[0].length)) return 'Yard: all rows need the same number of squares, at least one.'
      if (yard[0].length > 150) return 'Yard: at most 150 squares in a row.'
      if (yard.some((row) => /[^*o.]/.test(row))) return 'Yard: use * for a burning lantern, o for a dark one and . for an empty square.'
    },
  },
  examples: [
    { in: { yard: ['*o.oo', '.o..o', '.ooo*'] }, out: 3, why: 'Two lanterns burn at the start, and their light comes from both ends. The dark ones farthest away are lit in minute 3: the second square from the left in the bottom row and the second from the right in the top row.' },
    { in: { yard: ['*o.o'] }, out: -1, why: 'The empty square cuts off the last lantern. Nobody ever lights it.' },
    { in: { yard: ['*.*'] }, out: 0, why: 'No lantern is dark, so there is nothing to wait for.' },
  ],
  cases: [
    { name: 'Only empty squares', in: { yard: ['..', '..'] } },
    { name: 'One dark lantern, no light', in: { yard: ['o'] } },
    { name: 'Light from the middle', in: { yard: ['ooo', 'o*o', 'ooo'] } },
    { name: 'One long row', in: { yard: ['ooooo*'] } },
    { name: 'Light from both ends', in: { yard: ['*ooooo*'] } },
    { name: 'Each light has its own group', in: { yard: ['*o.oo*'] } },
    { name: 'Touching only at a corner', in: { yard: ['*.', '.o'] } },
    { name: 'A way with turns', in: { yard: ['*ooo', '...o', 'oooo', 'o...', 'oooo'] } },
    { name: 'One group has no light', in: { yard: ['*oo..', '....o', 'o*..o'] } },
    { name: 'Back up and to the left', in: { yard: ['ooo', 'o.o', 'o.*'] } },
  ],
  large: [150],
  random(r, n) {
    const rows = n ?? r.int(1, 5), cols = n ?? r.int(2, 6), empty = r.pick([0.1, 0.25]), lit = n ? 0.002 : 0.12
    return { yard: r.list(rows, () => r.list(cols, () => (r.chance(empty) ? '.' : r.chance(lit) ? '*' : 'o')).join('')) }
  },
  worst: (n) => ({ yard: Array.from({ length: n }, (_, r) => {
    const row = r % 2 === 0 ? 'o'.repeat(n) : r % 4 === 1 ? '.'.repeat(n - 1) + 'o' : 'o' + '.'.repeat(n - 1)
    return r ? row : '*' + row.slice(1)
  }) }),
  approaches: [{ code: { js: `
function minutesUntilLit(yard) {
  const grid = yard.map((row) => [...row]);
  const rows = grid.length, cols = grid[0].length;
  let wave = [], dark = 0, minutes = 0;              //@ begin
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] === "*") wave.push([r, c]);     //@ begin
      if (grid[r][c] === "o") dark++;                //@ begin
    }
  }

  while (dark > 0 && wave.length > 0) {
    minutes++;                                       //@ minute
    const next = [];                                 //@ minute
    for (const [r, c] of wave) {                     //@ spread
      for (const [y, x] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {   //@ spread
        if (y < 0 || y === rows || x < 0 || x === cols || grid[y][x] !== "o") continue;
        grid[y][x] = "*";                            //@ light
        dark--;                                      //@ light
        next.push([y, x]);                           //@ light
      }
    }
    wave = next;
  }

  return dark > 0 ? -1 : minutes;                    //@ end
}
` } }],
}
