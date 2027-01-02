// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const CLOSED = 2
const far = ([a, b], [c, d]) => Math.hypot(a - c, b - d)
const between = ([a, b], [c, d], k) => [a + (c - a) * k, b + (d - b) * k]
const table = (points, way) => points.map(([x, y]) => way.slice(1).map(([bx, by], k) => {
  const [ax, ay] = way[k], dx = bx - ax, dy = by - ay, square = dx * dx + dy * dy, across = dx * (y - ay) - dy * (x - ax)
  return [((x - ax) * dx + (y - ay) * dy) / square, across * across / square, square]
}))
const openPart = ([middle, apart, square], rope) => {
  const rest = rope * rope - apart, half = Math.sqrt(Math.max(0, rest) / square)
  return rest < 0 ? [CLOSED, 0] : [Math.max(0, middle - half), Math.min(1, middle + half)]
}
function entries(first, second, rope) {
  const sides = table(first, second), tops = table(second, first), cells = first.slice(1).map(() => [])
  const left = second.slice(1).map((_, j) => (j ? CLOSED : 0))
  let arrives = false
  for (let i = 0; i < cells.length; i++) {
    let below = CLOSED
    for (let j = 0; j < left.length; j++) {
      cells[i][j] = [left[j], below]
      const [a, b] = openPart(sides[i + 1][j], rope), [c, d] = openPart(tops[j + 1][i], rope)
      const right = below <= 1 ? a : Math.max(a, left[j]), top = left[j] <= 1 ? c : Math.max(c, below)
      left[j] = right <= b ? right : CLOSED
      below = top <= d ? top : CLOSED
    }
    arrives = left.at(-1) <= 1
  }
  return { cells, arrives }
}
const COLUMNS = 9, ROWS = 13
function spots(way, count) {
  const lengths = way.slice(1).map((p, i) => far(way[i], p)), all = lengths.reduce((a, b) => a + b, 0)
  return range(0, count).map((k) => {
    let rest = all * k / (count - 1), i = 0
    while (i < lengths.length - 1 && rest > lengths[i] + 1e-9) rest -= lengths[i++]
    return { i, part: Math.min(1, rest / lengths[i]), at: all * k / (count - 1) }
  })
}
function map(first, second, rope, cell) {
  const xs = spots(first, COLUMNS), ys = spots(second, ROWS).reverse(), { cells } = entries(first, second, rope)
  const place = (way, { i, part }) => between(way[i], way[i + 1], part), near = ys.map((y) => xs.map((x) => far(place(first, x), place(second, y)) <= rope + 1e-9))
  const good = [], now = []
  ys.forEach((y, r) => xs.forEach((x, c) => {
    if (!near[r][c] || (cell && (x.i > cell[0] || (x.i === cell[0] && y.i > cell[1])))) return
    const [left, below] = cells[x.i][y.i]
    if (y.part >= left - 1e-9 || x.part >= below - 1e-9) (cell && x.i === cell[0] && y.i === cell[1] ? now : good).push([r, c])
  }))
  return { rows: near.map((row) => row.map((yes) => (yes ? '.' : '#'))), top: xs.map((x) => String(Math.round(x.at))), left: ys.map((y) => String(Math.round(y.at))), tone: { good, now } }
}
const randomWay = (r, n, most) => {
  const way = [[r.int(0, most), r.int(0, most)]]
  while (way.length < n) { const [x, y] = way.at(-1), p = [r.int(0, most), r.int(0, most)]; way.push(p[0] === x && p[1] === y ? [x ? x - 1 : 1, y] : p) }
  return way
}
export default {
  level: 'very hard',
  sections: ['geometry', 'dp-grids'],
  call: {
    name: 'shortestRope',
    takes: {
      first: { type: 'int[][]', label: 'First ridge (points x, y)', min: 0, max: 1000, least: 2, upTo: 100, most: 5 },
      second: { type: 'int[][]', label: 'Second ridge (points x, y)', min: 0, max: 1000, least: 2, upTo: 100, most: 5 },
    },
    gives: 'double',
    valid({ first, second }) {
      for (const way of [first, second]) {
        if (way.some((p) => p.length !== 2)) return 'A point has two numbers, x and y.'
        if (way.some(([x, y], i) => i && x === way[i - 1][0] && y === way[i - 1][1])) return 'Two points that follow each other are never the same.'
      }
      return undefined
    },
  },
  examples: [
    { in: { first: [[0, 7], [0, 3], [12, 3]], second: [[0, 6], [10, 6], [2, 0], [12, 0]] }, out: 5, why: 'The second ridge has the shape of a Z. When the second climber is at (10, 6), the first one waits at (6, 3), in the middle of a piece. That takes 5. From there it is also 5 to (2, 0), the other bend of the Z.' },
    { in: { first: [[0, 0], [6, 8]], second: [[0, 8], [6, 0]] }, out: 8, why: 'The ridges cross, and the two could meet there. But they begin and end 8 apart.' },
    { in: { first: [[1, 1], [5, 1], [5, 4]], second: [[1, 1], [5, 1], [5, 4]] }, out: 0, why: 'Both ridges are the same. They go side by side and need no rope at all.' },
  ],
  hidden: [
    { name: 'One straight piece each, head to head', in: { first: [[0, 0], [7, 0]], second: [[7, 3], [0, 3]] }, breaks: 'Looking only at the moment when they pass each other. They begin and end much farther apart.', catches: ['Takes the nearest place of the other ridge'] },
    { name: 'The second one runs back', in: { first: [[0, 0], [20, 0]], second: [[0, 5], [16, 5], [4, 5], [20, 5]] }, breaks: 'Letting the first one run back as well. He has to wait at (10, 0) in the middle of his only piece.', catches: ['Lets the climbers turn back', 'Compares only the corners'] },
    { name: 'Waiting right at the start', in: { first: [[2, 2], [12, 2]], second: [[2, 2], [2, 9], [2, 2], [12, 2]] }, breaks: 'Starting both at once. The second one goes up and comes back first, and the first one does best to wait.', catches: ['Lets both go at an even speed'] },
    { name: 'Past the beginning of a piece', in: { first: [[4, 8], [6, 8]], second: [[6, 8], [0, 8], [8, 6]] }, breaks: 'Measuring to the line on which a piece lies. At (0, 8) the second climber stands on that line, but the first ridge begins 4 away from him.', catches: ['Measures to the whole line', 'Compares only the start and the end'] },
    { name: 'Far away and back again', in: { first: [[6, 8], [8, 12]], second: [[12, 10], [0, 0], [0, 14]] }, breaks: 'Measuring to the whole line again. From (0, 0) it is 10 to the beginning of the first ridge, and no place on it is nearer.', catches: ['Measures to the whole line', 'Lets both go at an even speed'] },
    { name: 'A point in the middle of a straight line', in: { first: [[0, 0], [3, 4], [9, 12]], second: [[0, 0], [6, 8], [9, 12]] }, breaks: 'Going from corner to corner. Both ridges are the same line, only cut in different places, and no rope is needed.', catches: ['Compares only the corners'] },
    { name: 'Two turns back, one after the other', in: { first: [[0, 4], [30, 4]], second: [[0, 0], [12, 0], [4, 0], [20, 8], [14, 8], [30, 8]] }, breaks: 'Handing on the whole open part of a wall. Where he waited at the first turn, the first climber cannot be behind it at the next one.' },
    { name: 'Largest size, by chance and moved', size: 100, make: (r, n) => { const first = randomWay(r, n, 600); return { first, second: first.map(([x, y]) => [x + 300, y + 400]) } }, want: () => 500, breaks: 'Following each way through the cells. The second ridge is the first one, moved by 500, so side by side they need a rope of exactly 500.', near: ['follow-every-way-through-the-cells'] },
    { name: 'Largest size, the hard place comes last', size: 100, make: (r, n) => ({ first: [...randomWay(r, n - 2, 150), [400, 150], [1000, 150]], second: [...randomWay(r, n - 4, 150), [400, 300], [900, 300], [500, 0], [1000, 0]] }), want: () => 250, breaks: 'Following each way through the cells. For a long time every place is allowed, and only at the end it shows that a rope is too short.', catches: ['follow-every-way-through-the-cells', 'Lets the climbers turn back', 'Compares only the corners', 'Takes the nearest place of the other ridge'] },
    { name: 'Largest size, twice the same ridge', size: 100, make: (r, n) => { const way = randomWay(r, n, 1000); return { first: way, second: way } }, want: () => 0, breaks: 'Dividing by the length of the rope, or a halving that never comes to an end near 0.' },
    { name: 'Largest size, one piece against 99', size: 100, make: (r, n) => ({ first: [[0, 500], [1000, 500]], second: range(0, n).map((i) => [Math.min(1000, Math.max(0, Math.round(1000 * i / (n - 1)) + (i % n ? r.int(-200, 200) : 0))), i % 2 ? 1000 : 0]) }), breaks: 'Losing the lowest place from cell to cell. The first climber stays on one piece for the whole trip and waits again and again.', catches: ['Lets the climbers turn back'] },
  ],
  random(r, n = 0) {
    if (n) return { first: randomWay(r, n, 1000), second: randomWay(r, n, 1000) }
    const most = r.pick([3, 8, 12])
    return { first: randomWay(r, r.int(2, 5), most), second: randomWay(r, r.int(2, 5), most) }
  },
  worst: (n) => ({ first: range(0, n).map((i) => [i % 2 ? 1000 : 0, 5 * i % 1001]), second: range(0, n).map((i) => [i % 2 ? 1000 : 0, (5 * i + 500) % 1001]) }),
  approaches: [{ code: { js: `
const CLOSED = 2;                // walls go from 0 to 1, so nobody gets through at 2

// One climber at each point, one on each piece: nearest place, distance², length²
function table(points, way) {
  return points.map(([x, y]) => way.slice(1).map(([bx, by], k) => {
    const [ax, ay] = way[k], dx = bx - ax, dy = by - ay, square = dx * dx + dy * dy;
    const across = dx * (y - ay) - dy * (x - ax);
    return [((x - ax) * dx + (y - ay) * dy) / square, across * across / square, square];
  }));
}

function openPart([middle, apart, square], rope) {
  const rest = rope * rope - apart;                                  //@ open
  if (rest < 0) return [CLOSED, 0];
  const half = Math.sqrt(rest / square);
  return [Math.max(0, middle - half), Math.min(1, middle + half)];
}

function shortestRope(first, second) {
  const sides = table(first, second), tops = table(second, first);   //@ walls
  const dist = ([a, b], [c, d]) => Math.hypot(a - c, b - d);
  const n = first.length - 1, m = second.length - 1;

  function longEnough(rope) {
    const left = Array(m).fill(CLOSED);          // lowest way in through each left wall
    left[0] = 0;
    for (let i = 0; i < n; i++) {
      let below = CLOSED;                        // and through the wall below
      for (let j = 0; j < m; j++) {
        const [a, b] = openPart(sides[i + 1][j], rope);              //@ right
        const [c, d] = openPart(tops[j + 1][i], rope);               //@ top
        const right = below <= 1 ? a : Math.max(a, left[j]);         //@ right
        const top = left[j] <= 1 ? c : Math.max(c, below);           //@ top
        left[j] = right <= b ? right : CLOSED;                       //@ right
        below = top <= d ? top : CLOSED;                             //@ top
      }
    }
    return left[m - 1] <= 1;                                         //@ last
  }

  let low = Math.max(dist(first[0], second[0]), dist(first[n], second[m])), high = 0;   //@ bounds
  for (const p of first) for (const q of second) high = Math.max(high, dist(p, q));   //@ bounds
  while (high - low > 1e-9) {
    const rope = (low + high) / 2;                                   //@ halve
    if (longEnough(rope)) high = rope;                    //@ enough
    else low = rope;                                                 //@ less
  }
  return high;                                                       //@ done
}
` } }],
}
