// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const some = (n, one) => `${n.toLocaleString('en-US')} ${one}${n === 1 ? '' : 's'}`
const name = ([r, c]) => `${r},${c}`
const isJump = ([r, c], [y, x]) => Math.abs((y - r) * (x - c)) === 2
const isWalk = (got, rows, cols, row, col) => {
  if (got.length !== rows || got.some((line) => !Array.isArray(line) || line.length !== cols)) return false
  const at = []
  got.forEach((line, r) => line.forEach((step, c) => { at[step] = [r, c] }))
  if (at.length !== rows * cols + 1 || at[1]?.[0] !== row || at[1]?.[1] !== col) return false
  for (let i = 1; i <= rows * cols; i++) if (!at[i] || (i > 1 && !isJump(at[i - 1], at[i]))) return false
  return true
}
export default {
  level: 'hard',
  call: {
    name: 'knightWalk',
    takes: {
      rows: { type: 'int', label: 'Rows', min: 1, max: 8, most: 4 },
      cols: { type: 'int', label: 'Columns', min: 1, max: 8, most: 5 },
      row: { type: 'int', label: 'Start row', min: 0, max: 7 },
      col: { type: 'int', label: 'Start column', min: 0, max: 7 },
    },
    gives: 'int[][]',
    valid: ({ rows, cols, row, col }) => (row >= rows || col >= cols ? 'The first field has to be on the board. Rows and columns are counted from 0.' : undefined),
  },
  same: (got, want, { rows, cols, row, col }) => Array.isArray(got) && (want.length ? isWalk(got, rows, cols, row, col) : got.length === 0),
  examples: [
    { in: { rows: 3, cols: 4, row: 0, col: 3 }, out: [[10, 7, 4, 1], [5, 2, 11, 8], [12, 9, 6, 3]], why: 'From 1 in the corner the knight jumps to 2, then to 3, and field 12 is the last. Each step is two fields one way and one to the side.' },
    { in: { rows: 3, cols: 3, row: 0, col: 0 }, out: [], why: 'No knight ever reaches the field in the middle: two fields further on is always outside.' },
    { in: { rows: 3, cols: 4, row: 0, col: 1 }, out: [], why: 'Same board as before, but from this field every walk ends too early.' },
    { in: { rows: 1, cols: 1, row: 0, col: 0 }, out: [[1]], why: 'The knight is there already.' },
  ],
  hidden: [
    { name: 'The board standing upright', in: { rows: 4, cols: 3, row: 3, col: 2 }, breaks: 'Code that always begins in the upper left corner.', catches: ['Leaves the numbers standing when it steps back', 'Always begins in the upper left corner', 'Takes any three fields for a jump, also in a straight line'] },
    { name: 'A single row', in: { rows: 1, cols: 5, row: 0, col: 2 }, breaks: 'Code that returns the half finished board when there is no walk.', catches: ['Returns the half finished board when there is no walk'] },
    { name: 'Four by four has no walk', in: { rows: 4, cols: 4, row: 0, col: 0 }, breaks: 'Code that takes any three fields for a jump, also in a straight line.', catches: ['Returns the half finished board when there is no walk', 'Takes any three fields for a jump, also in a straight line'] },
    { name: 'An odd board from the wrong colour', in: { rows: 3, cols: 5, row: 0, col: 1 }, breaks: 'Code that returns the half finished board when there is no walk.', catches: ['Returns the half finished board when there is no walk'] },
    { name: 'The rule leads into dead ends here', in: { rows: 3, cols: 7, row: 2, col: 2 }, breaks: 'Code that leaves the numbers standing when it steps back.', catches: ['Leaves the numbers standing when it steps back', 'Always begins in the upper left corner', 'Takes any three fields for a jump, also in a straight line'] },
    { name: 'Five by five from the middle', in: { rows: 5, cols: 5, row: 2, col: 2 }, breaks: 'Code that always begins in the upper left corner, or that leaves the numbers standing when it steps back.', catches: ['Leaves the numbers standing when it steps back', 'Always begins in the upper left corner', 'Takes any three fields for a jump, also in a straight line'] },
    { name: 'Five by six from the edge', in: { rows: 5, cols: 6, row: 0, col: 3 }, breaks: 'Code that takes any three fields for a jump, also in a straight line.', catches: ['Leaves the numbers standing when it steps back', 'Always begins in the upper left corner', 'Takes any three fields for a jump, also in a straight line'] },
    { name: 'Random, size 64', size: 64, make: 'random', breaks: 'Ways that are right but too slow. “Jump on, and take back what fails” runs out of time here in Python.', catches: ['jump-and-take-back: python', 'Leaves the numbers standing when it steps back', 'Takes any three fields for a jump, also in a straight line'], near: ['jump-and-take-back: js, java, cpp'] },
    { name: 'Hardest, size 64', size: 64, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Jump on, and take back what fails” runs out of time here.', catches: ['jump-and-take-back', 'Leaves the numbers standing when it steps back', 'Takes any three fields for a jump, also in a straight line'] },
  ],
  random: (r, n) => {
    const [rows, cols, row, col] = n > 60 ? [8, 8, ...r.pick([[0, 4], [3, 0], [3, 7], [5, 4], [2, 1], [1, 2]])]
      : n > 30 ? [6, 6, ...r.pick([[0, 5], [1, 4], [1, 3], [2, 1], [4, 0], [5, 0], [5, 4]])]
        : n > 12 ? [4, 5, ...r.pick([[0, 1], [0, 2], [3, 2], [3, 4]])] : r.pick([[3, 4], [4, 3], [3, 4], [4, 3], [3, 5], [2, 4], [4, 4], [1, 4]])
    return { rows, cols, row: row ?? r.int(0, rows - 1), col: col ?? r.int(0, cols - 1) }
  },
  worst: (n) => (n > 60 ? { rows: 8, cols: 8, row: 0, col: 2 } : n > 30 ? { rows: 6, cols: 6, row: 0, col: 0 } : { rows: 4, cols: 5, row: 0, col: 0 }),
  approaches: [{ code: { js: `
const JUMPS = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];

function knightWalk(rows, cols, row, col) {
  const board = Array.from({ length: rows }, () => Array(cols).fill(0));

  function free(r, c) {
    const around = JUMPS.map(([down, right]) => [r + down, c + right]);
    return around.filter(([y, x]) => board[y]?.[x] === 0);
  }

  function cutOff(r, c) {
    let single = 0;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (board[y][x]) continue;
        const beside = Math.abs((y - r) * (x - c)) === 2;
        const ways = free(y, x).length + (beside ? 1 : 0);
        if (ways === 0) return true;
        if (ways === 1) single++;
      }
    }
    return single > 1;
  }

  function go(r, c, step) {
    board[r][c] = step;
    if (step === rows * cols) return true;      //@ done
    if (!cutOff(r, c)) {                        //@ lost order
      const reach = free(r, c).map(([y, x]) => ({ y, x, ways: free(y, x).length }));
      reach.sort((a, b) => a.ways - b.ways);    //@ order
      for (const { y, x } of reach) {
        if (go(y, x, step + 1)) return true;    //@ go
      }
    }
    board[r][c] = 0;
    return false;
  }

  return go(row, col, 1) ? board : [];          //@ end
}
` } }],
}
