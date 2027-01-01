// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const some = (k, one) => (k === 1 ? `1 ${one}` : `${k} ${one}s`)
const KEYS = 'abcdefghi'
function scatter(r, rows, cols, signs, walls) {
  const cells = range(0, rows * cols).map(() => (r.chance(walls) ? '#' : '.')), places = r.shuffle(range(0, rows * cols))
  ;[...signs].slice(0, rows * cols).forEach((s, i) => { cells[places[i]] = s })
  return range(0, rows).map((y) => cells.slice(y * cols, y * cols + cols).join(''))
}
const plan = (n, at) => range(0, n).map((y) => range(0, n).map((x) => at[`${y},${x}`] ?? '.').join(''))
function tour(maze) {
  const spots = maze.flatMap((row, y) => [...row].flatMap((s, x) => (KEYS.includes(s) ? [[y, x]] : []))), y0 = maze.findIndex((row) => row.includes('*')), x0 = maze[y0].indexOf('*'), k = spots.length
  const far = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]), best = range(0, 1 << k).map(() => Array(k).fill(Infinity))
  spots.forEach((p, i) => { best[1 << i][i] = far([y0, x0], p) })
  for (let set = 1; set < 1 << k; set++) for (let i = 0; i < k; i++) if (best[set][i] < Infinity) for (let j = 0; j < k; j++) if (!((set >> j) & 1)) best[set | (1 << j)][j] = Math.min(best[set | (1 << j)][j], best[set][i] + far(spots[i], spots[j]))
  return k ? Math.min(...best.at(-1)) : 0
}
function corridor(n) {
  const cells = []
  for (let y = 0; y < n; y += 2) { for (let x = 0; x < n; x++) cells.push([y, y % 4 ? n - 1 - x : x]); if (y + 2 < n) cells.push([y + 1, y % 4 ? 0 : n - 1]) }
  return cells
}
function thereAndBack(n) {
  const cells = corridor(n), middle = cells.length >> 1, k = Math.min(9, Math.max(1, Math.floor(middle / 2) - 1)), gap = Math.floor(middle / (k + 1)), at = {}
  const put = (i, s) => { at[cells[i].join()] = s }
  put(middle, '*')
  for (let i = 0; i < k; i++) { const side = i % 2 ? 1 : -1; put(middle + side * gap * (i + 1), KEYS[i]); if (i + 1 < k) put(middle - side * (gap * i + 1), KEYS[i].toUpperCase()) }
  const free = new Set(cells.map(String))
  return { maze: range(0, n).map((y) => range(0, n).map((x) => at[`${y},${x}`] ?? (free.has(`${y},${x}`) ? '.' : '#')).join('')), steps: gap * k * k }
}
export default {
  level: 'hard',
  sections: ['matrices', 'bits'],
  call: {
    name: 'collectKeys',
    takes: { maze: { type: 'string[]', label: 'Rows of the cellar', least: 1, upTo: 30, most: 5 } },
    gives: 'int',
    valid({ maze }) {
      const text = maze.join('')
      if (!maze[0].length || maze.some((row) => row.length !== maze[0].length)) return 'Cellar: all rows need the same number of cells, at least one.'
      if (maze[0].length > 30) return 'Cellar: at most 30 cells in a row.'
      if (/[^#.*a-iA-I]/.test(text)) return 'Cellar: use # for a wall, . for floor, * for the start, and the letters a to i and A to I.'
      if (text.split('*').length !== 2) return 'Cellar: * has to be there exactly once.'
      for (const s of KEYS) if (text.split(s).length > 2) return `Cellar: the key ${s} may be there only once.`
    },
  },
  examples: [
    { in: { maze: ['a.#.b', '#.#A#', '..*..'] }, out: 12, why: 'Key b lies behind door A. So he fetches key a first, in 4 steps. Then he goes back over the start and through the door, 8 more steps.' },
    { in: { maze: ['a*.Bb'] }, out: -1, why: 'Key b lies behind the door that only key b opens.' },
    { in: { maze: ['c.a..*b'] }, out: 7, why: 'First one step to the right for b. Then to the left: a lies on the way to c.' },
  ],
  hidden: [
    { name: 'No key at all', in: { maze: ['.*', 'A.'] }, breaks: 'Waiting until something was picked up. There is no key, so he is ready before the first step.', catches: ['Wants a key for every door'] },
    { name: 'One key beside him', in: { maze: ['*', 'a'] }, breaks: 'Mixing up rows and columns. The cellar has two rows and one column.' },
    { name: 'A key without a door', in: { maze: ['a.*b', 'A...'] }, breaks: 'Collecting only keys for which there is a door. Nothing is locked with b, but he wants it too.', catches: ['Wants a key for every door'] },
    { name: 'There and back again', in: { maze: ['b.A.*.a'] }, breaks: 'Seeing each cell only once. To get to b he has to go back over the cells by which he came.', catches: ['Remembers the cell, not the keys'] },
    { name: 'A door with a detour around it', in: { maze: ['*Aa', '.#.', '...'] }, breaks: 'Walking through door A without its key. The key lies behind it, but the way round takes 6 steps.', catches: ['Walks through every door'] },
    { name: 'The letters are no order', in: { maze: ['a...*b'] }, breaks: 'Collecting a before b. The other way round it is 6 steps instead of 9.', catches: ['Collects the keys from a to i'] },
    { name: 'The nearest key is a trap', in: { maze: ['a..*.b.c'] }, breaks: 'Always going to the nearest key. That is b, then c, and then he has the long way back to a: 11 steps instead of 10.', catches: ['Goes to the nearest key'] },
    { name: 'Two keys on each side', in: { maze: ['ba...*..c..d'] }, breaks: 'Going to the nearest key again. c is nearer than a, but the two keys on the left are the shorter way to go twice.', catches: ['Goes to the nearest key'] },
    { name: 'The key to a missing door', in: { maze: ['*C.a', '.#.#', '...#'] }, breaks: 'Opening a door because he has some key. C stays shut, as there is no key c, so he has to go round.', catches: ['Walks through every door'] },
    { name: 'Two doors with one key', in: { maze: ['bA*a', '##.#', '#cA.'] }, breaks: 'Using up a key with the first door. Key a opens both, and he keeps it.', catches: ['Remembers the cell, not the keys'] },
    { name: 'Largest size, by chance', size: 30, make: 'random', breaks: 'Walking through doors without a key. Several of them stand in the way here.' },
    { name: 'Largest size, nine keys in a hall', size: 30, make: (r, n) => ({ maze: scatter(r, n, n, `*${KEYS}`, 0) }), want: ({ maze }) => tour(maze), breaks: 'Trying every order of the nine keys. There are 362,880, and each leg is a search through 900 cells.', catches: ['every-order', 'Collects the keys from a to i'] },
    { name: 'Largest size, one key is walled in', size: 30, make: (r, n) => ({ maze: plan(n, { '0,0': 'i', '0,1': '#', '1,0': '#', '1,1': '*', ...Object.fromEntries(range(0, Math.min(8, n - 2)).map((i) => [`${n - 1 - ((i * 7) % (n >> 1))},${2 + i * Math.max(1, Math.floor((n - 3) / 8))}`, KEYS[i]])) }) }), want: () => -1, breaks: 'Going on when nothing new is left. Eight keys can be collected in any order, but i lies behind walls.', catches: ['every-order'] },
    { name: 'Largest size, there and back', size: 30, make: (r, n) => ({ maze: thereAndBack(n).maze }), want: ({ maze }) => thereAndBack(maze.length).steps, breaks: 'Expecting a cell to be used only once or twice. Each key lies at the other end of the corridor, behind the door of the one before.', catches: ['Remembers the cell, not the keys', 'Walks through every door'] },
  ],
  random(r, n) {
    if (n) return { maze: scatter(r, n, n, `*abcde${'AABBCCDDEE'.slice(0, n)}`, 0.22) }
    const rows = r.int(1, 4), k = r.int(0, 3), doors = r.list(r.int(0, 3), () => r.pick([...'ABC'])).join('')
    return { maze: scatter(r, rows, r.int(rows > 1 ? 2 : 4, 6), `*${KEYS.slice(0, k)}${doors}`, r.pick([0, 0.15, 0.25])) }
  },
  approaches: [{ code: { js: `
function read(maze) {
  const rows = maze.length, cols = maze[0].length, text = [...maze.join('')];
  const near = text.map((_, cell) => {
    const r = Math.floor(cell / cols), c = cell % cols;
    return [[r - 1, c], [r, c + 1], [r + 1, c], [r, c - 1]]
      .filter(([y, x]) => y >= 0 && y < rows && x >= 0 && x < cols && maze[y][x] !== '#')
      .map(([y, x]) => y * cols + x);
  });
  const need = text.map((s) => (s >= 'A' && s <= 'I' ? 1 << (s.charCodeAt(0) - 65) : 0));
  const gives = text.map((s) => (s >= 'a' && s <= 'i' ? 1 << (s.charCodeAt(0) - 97) : 0));
  return { near, need, gives, start: text.indexOf('*') };
}

function collectKeys(maze) {
  const { near, need, gives, start } = read(maze);
  const every = gives.reduce((a, b) => a | b, 0);
  const seen = new Uint8Array(near.length * 512);
  seen[start * 512] = 1;                         //@ begin
  let ring = [[start, 0]];                       //@ begin
  for (let steps = 0; ring.length > 0; steps++) {
    const later = [];
    for (const [cell, keys] of ring) {           //@ take
      if (keys === every) return steps;          //@ done
      for (const there of near[cell]) {
        if ((need[there] & ~keys) > 0) {
          continue;                              //@ shut
        }
        const mine = keys | gives[there];        //@ pick
        if (seen[there * 512 + mine]) continue;
        seen[there * 512 + mine] = 1;            //@ go
        later.push([there, mine]);               //@ go
      }
    }
    ring = later;
  }
  return -1;                                     //@ end
}
` } }],
}
