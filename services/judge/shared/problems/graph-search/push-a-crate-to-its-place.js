// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const some = (k, one) => (k === 1 ? `1 ${one}` : `${k} ${one}${one.endsWith('push') ? 'es' : 's'}`)
const scatter = (r, rows, cols, walls) => {
  const cells = Array.from({ length: rows * cols }, () => (r.chance(walls) ? '#' : '.')), places = r.shuffle(range(0, rows * cols))
  ;[...'YCG'].forEach((s, i) => { cells[places[i]] = s })
  return range(0, rows).map((y) => cells.slice(y * cols, y * cols + cols).join(''))
}
const hall = (n, at) => range(0, n).map((r) => range(0, n).map((c) => at[`${r},${c}`] ?? '.').join(''))
export default {
  level: 'very hard',
  sections: ['matrices', 'shortest-paths'],
  call: {
    name: 'fewestPushes',
    takes: { plan: { type: 'string[]', label: 'Rows of the store', least: 1, upTo: 20, most: 6 } },
    gives: 'int',
    valid({ plan }) {
      const text = plan.join('')
      if (!plan[0].length || plan.some((row) => row.length !== plan[0].length)) return 'Store: all rows need the same number of cells, at least one.'
      if (plan[0].length > 20) return 'Store: at most 20 cells in a row.'
      if (/[^#.YCG]/.test(text)) return 'Store: use # for a wall, . for floor, and Y, C and G.'
      for (const s of 'YCG') if (text.split(s).length !== 2) return `Store: ${s} has to be there exactly once.`
    },
  },
  examples: [
    { in: { plan: ['###GY.', '....C.', '....#.'] }, out: 4, why: 'Walk round and push to the left twice. Now there is room to get to the left side of the crate. Push it to the right once, walk below it, and push it up.' },
    { in: { plan: ['C..', '.Y.', '..G'] }, out: -1, why: 'The crate stands in a corner. To push it to the right you would have to stand left of it, and there is a wall.' },
    { in: { plan: ['Y....', '.###.', '..GC.'] }, out: 1, why: 'It is a long way round to the right side of the crate. But walking does not count, so the answer is a single push.' },
  ],
  hidden: [
    { name: 'One row', in: { plan: ['YCG'] }, breaks: 'Assuming that there is a row above and below. Here every cell lies at the edge, and a single push does it.' },
    { name: 'One column, from below', in: { plan: ['G', 'C', 'Y'] }, breaks: 'Mixing up rows and columns. The plan is three cells high and one wide, and the crate goes up.' },
    { name: 'You stand on the wrong side', in: { plan: ['CYG.'] }, breaks: 'Pulling the crate along. Two steps to the right with the crate behind you would do it, but you can only push.', catches: ['Pulls the crate as well'] },
    { name: 'A wall behind the crate', in: { plan: ['Y..', '#CG'] }, breaks: 'Looking only at the cell in front of the crate. To push it to the right you would have to stand inside the wall.', catches: ['Forgets that somebody has to push'] },
    { name: 'The right side is in the next room', in: { plan: ['Y#...', '.#.CG'] }, breaks: 'Checking only that the cell behind the crate is free. It is, but the wall keeps you from ever getting there.', catches: ['Asks only whether the cell behind is free'] },
    { name: 'The crate is the plug', in: { plan: ['...#Y', '...CG'] }, breaks: 'Walking through the crate. Its place is right beside it, but you stand there too, and it closes the only gap. Five pushes are needed, not one.', catches: ['Walks through the crate', 'Remembers only the cell of the crate'] },
    { name: 'Push it away and bring it back', in: { plan: ['.#.Y.', '..#..', '...#.', '...CG'] }, breaks: 'Seeing each cell of the crate once only. It goes two cells to the left and comes back over the same ones, now with you behind it.', catches: ['Remembers only the cell of the crate'] },
    { name: 'The long way saves pushes', in: { plan: ['...G.', '...CY', '...##'] }, breaks: 'Searching for the fewest steps and counting the pushes on that way. That gives 5, but with more walking 3 are enough.', catches: ['Counts the pushes on the shortest walk', 'Counts the steps too'] },
    { name: 'Its place is right below it', in: { plan: ['..Y#.', '...C.', '...G.', '.....'] }, breaks: 'Believing the first arrival in an ordinary queue. The shortest walk takes 5 pushes, a longer one only 3.', catches: ['Counts the pushes on the shortest walk'] },
    { name: 'Largest size, by chance', size: 20, make: 'random', breaks: 'Searching with steps and pushes of the same price. Between two pushes there are long walks here.', catches: ['Counts the steps too'] },
    { name: 'Largest size, a roof over the crate', size: 20, make: (r, n, y = Math.max(0, n - 12), x = Math.max(1, n - 12)) => ({ plan: hall(n, { [`${y},${x}`]: 'Y', [`${y},${x + 1}`]: '#', [`${y},${x + 2}`]: '#', [`${y},${x + 3}`]: '#', [`${y + 1},${x + 1}`]: 'C', [`${y + 4},${x + 1}`]: 'G' }) }), want: () => 5, breaks: 'Searching for the shortest walk. It takes 11 pushes here, and with a longer walk 5 are enough.', catches: ['Counts the pushes on the shortest walk'] },
    { name: 'Largest size, the crate in the door', size: 20, make: (r, n, wall = Math.max(3, n >> 1), door = Math.min(7, n - 2)) => ({ plan: range(0, n).map((y) => range(0, n).map((x) => (y === door && x === wall ? 'C' : x === wall ? '#' : y === 2 && x === n - 1 ? 'Y' : y === door && x === wall + Math.max(1, n >> 2) ? 'G' : '.')).join('')) }), want: ({ plan }) => 4 + Math.max(1, plan.length >> 2), breaks: 'Walking through the crate, which closes the only door. It has to go two cells out of the way first, and then back through the door.', catches: ['Walks through the crate', 'Remembers only the cell of the crate'] },
    { name: 'Largest size, an empty hall', size: 20, make: (r, n) => ({ plan: hall(n, { '0,0': 'Y', '1,1': 'C', [`${n - 1},${n - 1}`]: 'G' }) }), want: ({ plan }) => 2 * (plan.length - 2), breaks: 'Trying one way after the other. In an empty hall the crate has billions of shortest ways to the opposite corner.', catches: ['Counts the steps too'] },
    { name: 'Largest size, stuck at the edge', size: 20, make: (r, n) => ({ plan: hall(n, { '0,0': 'Y', [`${n - 1},${n >> 2}`]: 'C', [`3,${n >> 1}`]: 'G' }) }), want: () => -1, breaks: 'Forgetting that you have to stand somewhere. The crate lies in the last row, and below it there is no floor to push from.', catches: ['Forgets that somebody has to push'] },
    {
      name: 'Largest size, five rooms in a row', size: 20,
      make: (r, size, n = Math.max(8, size - (size % 4))) => ({ plan: range(0, n).map((y) => range(0, n).map((x) => (y === 0 && x === 0 ? 'Y' : y === 2 && x === 2 ? 'C' : y === 2 && x === n - 2 ? 'G' : x % 4 === 0 && x > 0 && x < n - 1 && y !== (x % 8 ? n - 3 : 2) ? '#' : '.')).join('')) }),
      want: ({ plan: { length: n } }) => n - 4 + (n - 5) * 2 * (n >> 3),
      breaks: 'Expecting a small answer. The crate goes through four doors, at the bottom and at the top in turn, and that takes 76 pushes.', catches: ['Counts the steps too'],
    },
  ],
  random(r, n) {
    if (n) return { plan: scatter(r, n, n, 0.2) }
    const rows = r.int(1, 5)
    return { plan: scatter(r, rows, r.int(rows > 2 ? 2 : rows > 1 ? 3 : 4, 6), r.chance(0.3) ? 0 : 0.18) }
  },
  approaches: [{ code: { js: `
function neighbours(plan) {
  const rows = plan.length, cols = plan[0].length, near = [];
  const free = (r, c) => r >= 0 && r < rows && c >= 0 && c < cols && plan[r][c] !== '#';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const around = [[r - 1, c], [r, c + 1], [r + 1, c], [r, c - 1]];
      near.push(around.map(([y, x]) => (free(y, x) ? y * cols + x : -1)));
    }
  }
  return near;
}

function reached(near, you, crate) {
  const seen = Array(near.length).fill(false), cells = [you];
  seen[you] = true;
  for (let i = 0; i < cells.length; i++) {
    for (const y of near[cells[i]]) {
      if (y < 0 || y === crate || seen[y]) continue;
      seen[y] = true;
      cells.push(y);
    }
  }
  return seen;
}

function fewestPushes(plan) {
  const near = neighbours(plan), text = plan.join(''), goal = text.indexOf('G');
  const known = Array(4 * text.length).fill(false);
  const waiting = [[text.indexOf('C'), text.indexOf('Y'), 0]];
  for (let i = 0; i < waiting.length; i++) {
    const [crate, you, pushes] = waiting[i];                 //@ take
    if (crate === goal) return pushes;                       //@ done
    const cells = reached(near, you, crate);                 //@ walk
    for (let d = 0; d < 4; d++) {
      const to = near[crate][d], behind = near[crate][(d + 2) % 4];
      if (to < 0 || behind < 0 || !cells[behind] || known[4 * to + d]) continue;
      known[4 * to + d] = true;                              //@ push
      waiting.push([to, crate, pushes + 1]);                 //@ push
    }
  }
  return -1;                                                 //@ end
}
` } }],
}
