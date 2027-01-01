// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const winding = (n) => {
  const last = n - ((n - 1) % 4)
  return range(0, n).map((r) => (r >= last ? '#'.repeat(n - 1) + '.' : r % 2 === 0 ? '.'.repeat(n) : r % 4 === 1 ? '#'.repeat(n - 1) + '.' : '.' + '#'.repeat(n - 1)))
}
export default {
  level: 'medium',
  call: {
    name: 'shortestWay',
    takes: { maze: { type: 'string[]', label: 'Rows of the maze', least: 1, upTo: 150, most: 7 } },
    gives: 'int',
    valid({ maze }) {
      if (!maze[0].length || maze.some((row) => row.length !== maze[0].length)) return 'Maze: all rows need the same number of cells, at least one.'
      if (maze[0].length > 150) return 'Maze: at most 150 cells in a row.'
      if (maze.some((row) => /[^#.]/.test(row))) return 'Maze: use # for a hedge and . for a path.'
      if (maze[0][0] !== '.' || maze.at(-1).at(-1) !== '.') return 'Maze: the first and the last cell have to be free.'
    },
  },
  examples: [
    { in: { maze: ['.###.#', '..#...', '.##.#.', '.##...', '....#.'] }, out: 11, why: 'Down the left side, along the lowest row, one step up again and then to the right. The loop at the top would also lead to the exit, but it takes 15 steps.' },
    { in: { maze: ['..#', '.#.', '#..'] }, out: -1, why: 'The two halves touch only at corners. Nobody gets through there.' },
    { in: { maze: ['...', '.#.', '...'] }, out: 4, why: 'Two ways lead around the hedge in the middle. Both take 4 steps.' },
  ],
  cases: [
    { name: 'One cell', in: { maze: ['.'] } },
    { name: 'A straight path', in: { maze: ['......'] } },
    { name: 'A path down', in: { maze: ['.', '.', '.'] } },
    { name: 'No hedges', in: { maze: ['.....', '.....', '.....', '.....'] } },
    { name: 'Walled in at the entrance', in: { maze: ['.#.', '##.', '...'] } },
    { name: 'Walled in at the exit', in: { maze: ['...', '.##', '.#.'] } },
    { name: 'Winding', in: { maze: ['.....', '####.', '.....', '.####', '.....'] } },
    { name: 'A step to the left', in: { maze: ['...', '##.', '...', '.##', '...'] } },
    { name: 'A long dead end', in: { maze: ['.......', '.#####.', '.#...#.', '.#.###.', '.#.....', '.######', '.......'] } },
    { name: 'A bay above the straight path', in: { maze: ['.#...#', '......'] } },
  ],
  large: [60, 150],
  random(r, n) {
    const rows = n ?? r.int(1, 4), cols = n ?? r.int(2, 5), hedge = r.pick(n ? [0.1, 0.25, 0.36] : [0.25, 0.35, 0.45])
    return { maze: r.list(rows, (y) => r.list(cols, (x) => (y + x > 0 && y + x < rows + cols - 2 && r.chance(hedge) ? '#' : '.')).join('')) }
  },
  worst: (n) => ({ maze: winding(n) }),
  approaches: [{ code: { js: `
function shortestWay(maze) {
  const rows = maze.length, cols = maze[0].length;
  const steps = maze.map(() => Array(cols).fill(-1));   // -1: not reached yet
  steps[0][0] = 0;                                      //@ begin
  const queue = [[0, 0]];                               //@ begin
  for (let front = 0; front < queue.length; front++) {
    const [r, c] = queue[front];                        //@ take
    if (r === rows - 1 && c === cols - 1) {
      return steps[r][c];                               //@ found
    }
    for (const [y, x] of [[r - 1, c], [r, c + 1], [r + 1, c], [r, c - 1]]) {
      if (y < 0 || y === rows || x < 0 || x === cols) continue;
      if (maze[y][x] === "." && steps[y][x] === -1) {
        steps[y][x] = steps[r][c] + 1;                  //@ mark
        queue.push([y, x]);                             //@ mark
      }
    }
  }
  return -1;                                            //@ none
}
` } }],
}
