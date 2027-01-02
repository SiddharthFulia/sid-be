// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'waysThrough',
    takes: { maze: { type: 'string[]', label: 'Rows of the maze', least: 1, upTo: 5, most: 4 } },
    gives: 'string[]',
    valid({ maze }) {
      if (!maze[0].length || maze.some((row) => row.length !== maze[0].length)) return 'Maze: all rows need the same number of cells, at least one.'
      if (maze[0].length > 5) return 'Maze: at most 5 cells in a row.'
      if (maze.some((row) => /[^#.]/.test(row))) return 'Maze: use # for a wall and . for a free cell.'
      if (maze[0][0] !== '.' || maze.at(-1).at(-1) !== '.') return 'Maze: the first and the last cell have to be free.'
    },
  },
  examples: [
    { in: { maze: ['..#.', '#.#.', '#...', '....'] }, out: ['RDDRRD', 'RDDRDR', 'RDDDRR', 'RDDDRURD'], why: 'Three ways take 6 steps. The fourth goes down to the last row, one cell up again and round by the right side: 8 steps.' },
    { in: { maze: ['.....', '.###.', '.....'] }, out: ['RRRRDD', 'DDRRRR'], why: 'Round the wall on one side or on the other.' },
    { in: { maze: ['.#', '..', '#.'] }, out: ['DRD'], why: 'The mouse never has a choice.' },
    { in: { maze: ['..#.', '.#..', '#...'] }, out: [], why: 'The walls stand corner to corner, and the mouse cannot run diagonally.' },
  ],
  hidden: [
    { name: 'Mouse and cheese in one cell', in: { maze: ['.'] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'A corridor', in: { maze: ['.....'] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'A shaft', in: { maze: ['.', '.', '.'] }, breaks: '“And” where “or” is meant, or the other way round, in the one condition that matters here.' },
    { name: 'A square without walls', in: { maze: ['..', '..'] }, breaks: 'Code that forgets to close the first cell.', catches: ['Forgets to close the first cell'] },
    { name: 'A room of three by three', in: { maze: ['...', '...', '...'] }, breaks: 'Code that never opens a cell again.', catches: ['Never opens a cell again', 'Runs only right and down', 'Forgets to close the first cell', 'Lists only the shortest ways'] },
    { name: 'Only to the left goes on', in: { maze: ['...', '##.', '...', '.##', '...'] }, breaks: 'Code that runs only right and down.', catches: ['Runs only right and down'] },
    { name: 'The mouse is walled in', in: { maze: ['.#..', '#...', '....'] }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'The cheese is walled in', in: { maze: ['....', '...#', '..#.'] }, breaks: '“And” where “or” is meant, or the other way round, in the one condition that matters here.' },
    { name: 'Four by five without walls', in: { maze: ['....', '....', '....', '....', '....'] }, breaks: 'Code that lists only the shortest ways.', catches: ['Never opens a cell again', 'Runs only right and down', 'Forgets to close the first cell', 'Lists only the shortest ways'] },
    { name: 'Five by five with two walls', in: { maze: ['.....', '.#...', '.....', '...#.', '.....'] }, breaks: 'Code that never opens a cell again, or that lists only the shortest ways.', catches: ['Never opens a cell again', 'Runs only right and down', 'Forgets to close the first cell', 'Lists only the shortest ways'] },
  ],
  same: 'any order',
  random: (r) => {
    const rows = r.int(1, 4), cols = r.int(2, rows === 4 ? 4 : 5), wall = rows * cols > 11 ? 0.32 : 0.2
    const maze = r.list(rows, () => r.list(cols, () => (r.chance(wall) ? '#' : '.')))
    maze[0][0] = maze[rows - 1][cols - 1] = '.'
    return { maze: maze.map((row) => row.join('')) }
  },
  approaches: [{ code: { js: `
const MOVES = [['R', 0, 1], ['D', 1, 0], ['L', 0, -1], ['U', -1, 0]];

function waysThrough(maze) {
  const rows = maze.length, cols = maze[0].length, wall = '#'.repeat(cols + 2);
  const framed = [wall, ...maze.map((row) => '#' + row + '#'), wall];
  const free = framed.map((row) => [...row].map((x) => x === '.'));
  const found = [], way = [];                        //@ begin

  function light() {
    const lit = free.map((row) => row.map(() => false)), todo = [[rows, cols]];
    lit[rows][cols] = true;
    for (const [r, c] of todo) {
      for (const [, down, right] of MOVES) {
        const y = r + down, x = c + right;
        if (free[y][x] && !lit[y][x]) { lit[y][x] = true; todo.push([y, x]); }
      }
    }
    return lit;
  }

  function go(r, c) {
    if (r === rows && c === cols) {
      found.push(way.join(''));                      //@ found
      return;
    }
    free[r][c] = false;
    const lit = light();                             //@ light
    for (const [letter, down, right] of MOVES) {
      if (!lit[r + down][c + right]) continue;       //@ dark
      way.push(letter);                              //@ step
      go(r + down, c + right);
      way.pop();
    }
    free[r][c] = true;                               //@ back
  }

  go(1, 1);
  return found;                                      //@ end
}
` } }],
}
