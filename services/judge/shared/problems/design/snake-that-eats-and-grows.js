// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const STEP = { U: [-1, 0], D: [1, 0], L: [0, -1], R: [0, 1] }
export default {
  level: 'medium',
  call: {
    kind: 'class',
    name: 'Snake',
    takes: {
      rows: { type: 'int', label: 'Rows', min: 1, max: 200, most: 5 },
      cols: { type: 'int', label: 'Columns', min: 1, max: 200, most: 6 },
      food: { type: 'int[][]', label: 'Food in order [row, column]', min: 0, max: 199, least: 0, upTo: 10000, wide: 2, most: 6 },
      calls: { type: 'calls', label: 'Moves, one after the other', least: 1, upTo: 40000, most: 12 },
    },
    does: { go: { takes: { way: 'char' }, gives: 'int' } },
    valid({ rows, cols, food, calls }) {
      if (calls.some(([, way]) => !STEP[way])) return 'Each move is U, D, L or R.'
      const out = food.find(([r, c]) => r >= rows || c >= cols)
      if (out) return `The food at [${out}] lies outside of the field.`
    },
  },
  examples: [
    { in: { rows: 3, cols: 4, food: [[0, 2], [1, 2], [1, 1], [1, 0]], calls: [['go', 'R'], ['go', 'R'], ['go', 'D'], ['go', 'L'], ['go', 'U'], ['go', 'L'], ['go', 'D'], ['go', 'R'], ['go', 'D']] }, out: [1, 2, 3, 4, 4, 4, 5, -1, -1], why: 'After four moves the snake is 4 long and lies in a square. The move up works, because the tail leaves this cell just in time. With 5 cells the last move to the right hits its own body.' },
    { in: { rows: 1, cols: 5, food: [[0, 3], [0, 1]], calls: [['go', 'R'], ['go', 'R'], ['go', 'R'], ['go', 'L'], ['go', 'L']] }, out: [1, 1, 2, 2, 3], why: 'The head passes [0, 1] at the start, but this food appears only after the first one was eaten. A snake of 2 cells can turn on the spot.' },
    { in: { rows: 2, cols: 2, food: [], calls: [['go', 'D'], ['go', 'D'], ['go', 'U']] }, out: [1, -1, -1], why: 'The second move leaves the field. After that nothing counts any more, not even a move that would be allowed.' },
  ],
  hidden: [
    { name: 'A field with a single cell', in: { rows: 1, cols: 1, food: [], calls: [['go', 'R'], ['go', 'L']] }, breaks: '“And” where “or” is meant, or the other way round, in the one condition that matters here.' },
    { name: 'Up from the corner', in: { rows: 3, cols: 3, food: [[1, 1]], calls: [['go', 'U'], ['go', 'D']] }, breaks: 'Code that goes on after a crash as if nothing had happened.', catches: ['Goes on after a crash as if nothing had happened'] },
    { name: 'Along all four edges without food', in: { rows: 2, cols: 3, food: [[0, 0]], calls: [['go', 'R'], ['go', 'R'], ['go', 'D'], ['go', 'L'], ['go', 'L'], ['go', 'U'], ['go', 'U']] }, breaks: '“And” where “or” is meant, or the other way round, in the one condition that matters here.' },
    { name: 'Turning back with three cells', in: { rows: 1, cols: 4, food: [[0, 1], [0, 2]], calls: [['go', 'R'], ['go', 'R'], ['go', 'L'], ['go', 'R']] }, breaks: 'Code that only looks at the edges and not at its own body.', catches: ['Only looks at the edges and not at its own body', 'Goes on after a crash as if nothing had happened'] },
    { name: 'Four cells going round and round', in: { rows: 2, cols: 2, food: [[0, 1], [1, 1], [1, 0]], calls: [['go', 'R'], ['go', 'D'], ['go', 'L'], ['go', 'U'], ['go', 'R'], ['go', 'D'], ['go', 'L']] }, breaks: 'Code that lets the tail leave only after the head has arrived.', catches: ['Lets the tail leave only after the head has arrived'] },
    { name: 'Food under its own tail', in: { rows: 2, cols: 2, food: [[0, 1], [1, 1], [1, 0], [0, 0]], calls: [['go', 'R'], ['go', 'D'], ['go', 'L'], ['go', 'U'], ['go', 'R']] }, breaks: 'Code that only looks at the edges and not at its own body.', catches: ['Only looks at the edges and not at its own body'] },
    { name: 'Over the right edge', in: { rows: 3, cols: 2, food: [[0, 1]], calls: [['go', 'R'], ['go', 'R'], ['go', 'L']] }, breaks: 'Code that goes on after a crash as if nothing had happened.', catches: ['Goes on after a crash as if nothing had happened'] },
    { name: 'Over the left edge', in: { rows: 3, cols: 3, food: [[1, 0]], calls: [['go', 'D'], ['go', 'L'], ['go', 'R']] }, breaks: 'Code that goes on after a crash as if nothing had happened.', catches: ['Goes on after a crash as if nothing had happened'] },
    { name: 'The second food is passed too early', in: { rows: 2, cols: 4, food: [[0, 2], [0, 1], [1, 1]], calls: [['go', 'R'], ['go', 'R'], ['go', 'D'], ['go', 'L'], ['go', 'U'], ['go', 'R'], ['go', 'D'], ['go', 'L']] }, breaks: 'Code that eats every piece of food, whether it is its turn or not.', catches: ['Eats every piece of food, whether it is its turn or not'] },
    { name: 'A field with a single square', in: { rows: 1, cols: 1, food: [], calls: [['go', 'R']] }, breaks: 'Code that only looks at the wall after the move, or that lets the snake come back in on the other side.' },
    { name: 'Random, size 40,000', size: 40000, make: 'random', breaks: 'Code that eats every piece of food, whether it is its turn or not.', catches: ['Only looks at the edges and not at its own body', 'Eats every piece of food, whether it is its turn or not'] },
    { name: 'Hardest, size 40,000', size: 40000, make: 'worst', breaks: 'Work that grows faster than it has to, on the input that makes the most of it.', near: ['compare-with-the-whole-body: python'] },
  ],
  random(r, n = r.int(4, 12)) {
    const big = n > 12, rows = big ? r.int(20, 40) : r.int(2, 4), cols = big ? r.int(20, 40) : r.int(2, 5)
    const body = [0], food = [], calls = [], covered = new Set([0])
    let head = [0, 0], tail = 0, visited = new Set([0]), stuck = false
    const reach = (way) => [head[0] + STEP[way][0], head[1] + STEP[way][1]]
    const inside = ([row, col]) => row >= 0 && col >= 0 && row < rows && col < cols
    while (calls.length < n) {
      const open = (to) => inside(to) && !covered.has(to[0] * cols + to[1])
      const free = stuck ? [] : Object.keys(STEP).filter((way) => open(reach(way)))
      // A long snake looks for room, or the large tests would be over after a few moves.
      const roomy = big && r.chance(0.8) ? free.filter((way) => { const [row, col] = reach(way); return Object.values(STEP).filter(([a, b]) => open([row + a, col + b])).length > 1 }) : []
      const way = roomy.length ? r.pick(roomy) : free.length && r.chance(big ? 1 : 0.9) ? r.pick(free) : r.pick(['U', 'D', 'L', 'R'])
      const to = reach(way), cell = to[0] * cols + to[1]
      calls.push(['go', way])
      if (stuck || !inside(to)) { stuck = true; continue }
      if (food.length < (big ? 10000 : 6) && !visited.has(cell) && r.chance(big ? (food.length < 12 ? 0.3 : 0.01) : 0.6)) { food.push(to); visited = new Set() }
      else { visited.add(cell); covered.delete(body[tail++]) }
      if (covered.has(cell)) stuck = true
      covered.add(cell)
      body.push(cell)
      head = to
    }
    return { rows, cols, food, calls }
  },
  worst(n) {
    const side = Math.min(200, Math.ceil(Math.sqrt(n + 1))), way = (i) => (i % side === 0 ? 'D' : Math.floor(i / side) % 2 ? 'L' : 'R')
    const place = (i) => { const row = Math.floor(i / side), at = i % side; return [row, row % 2 ? side - 1 - at : at] }
    return { rows: side, cols: side, food: Array.from({ length: Math.floor(n / 4) }, (_, i) => place(i + 1)), calls: Array.from({ length: n }, (_, i) => ['go', way(i + 1)]) }
  },
  approaches: [{ code: { js: `
const STEP = { U: [-1, 0], D: [1, 0], L: [0, -1], R: [0, 1] };

class Snake {
  constructor(rows, cols, food) {
    Object.assign(this, { rows, cols, food });
    // each cell as row * cols + column
    this.times = Array(rows * cols).fill(-Infinity);
    this.times[0] = 0;                           //@ begin
    this.row = this.col = 0;                     //@ begin
    this.time = this.eaten = 0;                  //@ begin
    this.over = false;                           //@ begin
  }
  go(way) {
    if (this.over) return -1;                    //@ over
    this.row += STEP[way][0];                    //@ step
    this.col += STEP[way][1];                    //@ step
    this.time++;                                 //@ step
    const { row, col } = this, cell = row * this.cols + col;
    if (row < 0 || col < 0 || row >= this.rows || col >= this.cols) {
      this.over = true;                          //@ wall
      return -1;                                 //@ wall
    }
    const next = this.food[this.eaten];
    if (next && next[0] === row && next[1] === col) {
      this.eaten++;                              //@ eat
    }
    const size = this.eaten + 1;
    if (this.time - this.times[cell] < size) {   //@ ask
      this.over = true;                          //@ crash
      return -1;                                 //@ crash
    }
    this.times[cell] = this.time;                //@ move
    return size;                                 //@ move
  }
}
` } }],
}
