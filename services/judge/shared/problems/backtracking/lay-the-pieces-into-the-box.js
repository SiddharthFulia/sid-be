// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const letter = (p) => String.fromCharCode(65 + p)
const cellsOf = (piece) => piece.split('/').flatMap((row, r) => [...row].flatMap((x, c) => (x === '#' ? [[r, c]] : [])))
const textOf = (cells) => {
  const top = Math.min(...cells.map(([r]) => r)), left = Math.min(...cells.map(([, c]) => c)), rows = []
  for (const [r, c] of cells) (rows[r - top] ??= [])[c - left] = '#'
  const width = Math.max(...rows.map((row) => row.length))
  return rows.map((row) => Array.from({ length: width }, (_, c) => row[c] ?? '.').join('')).join('/')
}
function spotsOf(piece, height, width) {
  const found = new Map()
  let cells = cellsOf(piece)
  for (let turn = 0; turn < 8; turn++) {
    cells = cells.map(([r, c]) => [c, -r])
    if (turn === 4) cells = cells.map(([r, c]) => [r, -c])
    const top = Math.min(...cells.map(([r]) => r)), left = Math.min(...cells.map(([, c]) => c))
    for (let down = 0; down < height; down++) for (let right = 0; right < width; right++) {
      const spot = cells.map(([r, c]) => [r - top + down, c - left + right])
      if (spot.some(([r, c]) => r >= height || c >= width)) continue
      const numbers = spot.map(([r, c]) => r * width + c).sort((a, b) => a - b)
      found.set(numbers.join(), numbers)
    }
  }
  return [...found.values()]
}
const connected = (piece) => {
  const cells = cellsOf(piece), seen = new Set([0]), queue = [0]
  for (const i of queue) cells.forEach(([r, c], k) => { if (!seen.has(k) && Math.abs(r - cells[i][0]) + Math.abs(c - cells[i][1]) === 1) { seen.add(k); queue.push(k) } })
  return seen.size === cells.length
}
const sizeOf = (pieces) => pieces.reduce((sum, piece) => sum + cellsOf(piece).length, 0)
function packed(rows, { height, width, pieces }) {
  if (!Array.isArray(rows) || rows.length !== height || rows.some((row) => typeof row !== 'string' || row.length !== width)) return false
  const all = rows.join('')
  return sizeOf(pieces) === height * width && pieces.every((piece, p) => {
    const mine = [...all].flatMap((x, i) => (x === letter(p) ? [i] : [])).join()
    return spotsOf(piece, height, width).some((spot) => spot.join() === mine)
  })
}
function cut(r, height, width, big) {
  const owner = Array(height * width).fill(-1), pieces = []
  for (let i = 0; i < owner.length; i++) {
    if (owner[i] >= 0) continue
    const mine = [i], size = r.int(2, big)
    owner[i] = pieces.length
    while (mine.length < size) {
      const free = mine.flatMap((c) => [[c - width, true], [c + width, true], [c - 1, c % width > 0], [c + 1, c % width < width - 1]]).filter(([c, ok]) => ok && owner[c] === -1).map(([c]) => c)
      if (!free.length) break
      const c = r.pick(free)
      owner[c] = pieces.length
      mine.push(c)
    }
    pieces.push(mine.map((c) => [Math.floor(c / width), c % width]))
  }
  return pieces.map((cells) => {
    let turned = cells
    for (let k = r.int(0, 3); k > 0; k--) turned = turned.map(([a, b]) => [b, -a])
    return textOf(r.chance(0.5) ? turned.map(([a, b]) => [a, -b]) : turned)
  })
}
function small(r) {
  for (;;) {
    const height = r.int(1, 4), width = r.int(2, 4), pieces = r.shuffle(cut(r, height, width, 5))
    if (pieces.length > 6) continue
    const dice = r.int(1, 10)
    if (dice === 1 && pieces.length > 1) pieces.pop()
    if (dice === 2 && pieces.length < 6) pieces.push(r.pick(['#', '##', '#./##']))
    if (dice === 3 || dice === 4) pieces[0] = r.pick(['#', '##', '###', '##/#.', '##/##', '##./.##', '####', '###/.#.'].filter((p) => cellsOf(p).length === cellsOf(pieces[0]).length).concat(pieces[0]))
    return { height, width, pieces }
  }
}
export default {
  level: 'hard',
  sections: ['matrices'],
  call: {
    name: 'packBox',
    takes: {
      height: { type: 'int', label: 'Rows of the box', min: 1, max: 6, most: 4 },
      width: { type: 'int', label: 'Columns of the box', min: 1, max: 6, most: 5 },
      pieces: { type: 'string[]', label: 'Pieces', least: 1, upTo: 9, most: 6 },
    },
    gives: 'string[]',
    valid({ pieces }) {
      for (const piece of pieces) {
        if (!/^[#./]+$/.test(piece)) return 'A piece is written with #, . and / between its rows.'
        const rows = piece.split('/')
        if (rows.some((row) => !row.length || row.length !== rows[0].length)) return `All rows of a piece have the same length, and ${piece} has rows of different lengths.`
        const size = cellsOf(piece).length
        if (size < 1 || size > 5) return 'A piece has 1 to 5 cells of wood.'
        if (!rows.every((row) => row.includes('#')) || !rows[0].split('').every((_, c) => rows.some((row) => row[c] === '#'))) return `${piece} has an empty row or column at its edge.`
        if (!connected(piece)) return `The cells of ${piece} do not hang together.`
      }
    },
  },
  same: (got, want, input) => (want.length === 0 ? Array.isArray(got) && got.length === 0 : packed(got, input)),
  examples: [
    { in: { height: 4, width: 4, pieces: ['#/#/#', '###', '.##/.#./##.', '.##/###'] }, out: ['AAAB', 'DCCB', 'DDCB', 'DDCC'], why: 'A and B are turned by a quarter, C is mirrored, D is turned. All 16 cells are covered.' },
    { in: { height: 2, width: 4, pieces: ['##./.##', '.##/##.'] }, out: [], why: 'The number of cells is right. But wherever one of the two lies, it leaves a cell in a corner that the other cannot fill alone.' },
    { in: { height: 1, width: 3, pieces: ['##'] }, out: [], why: 'The piece fits, but one cell of the box stays empty.' },
  ],
  hidden: [
    { name: 'One cell', in: { height: 1, width: 1, pieces: ['#'] }, breaks: 'Anything that needs a second piece or a second row. The box is full with A alone.' },
    { name: 'A long piece in a low box', in: { height: 1, width: 5, pieces: ['#/#/#/#/#'] }, breaks: 'Laying pieces down only as they are written. This one comes upright and has to be turned.', catches: ['Never turns a piece'] },
    { name: 'The other side up', in: { height: 3, width: 3, pieces: ['##/##/#.', '..#/###'] }, breaks: 'Stopping after four quarter turns. Here one of the two has to be turned over to its other side.', catches: ['Turns pieces but never mirrors them'] },
    { name: 'Turned over, three pieces', in: { height: 3, width: 4, pieces: ['##', '...#/####', '.#/##/.#/.#'] }, breaks: 'Mirroring after you have given up. The forms of both sides belong to the list from the beginning.', catches: ['Turns pieces but never mirrors them'] },
    { name: 'The first choice is wrong', in: { height: 2, width: 3, pieces: ['#', '#/#', '#./##'] }, breaks: 'Leaving a piece where it fits first. With A and B side by side in the upper row, the corner C finds no place.', catches: ['Never takes a piece back'] },
    { name: 'A hole in the corner', in: { height: 3, width: 4, pieces: ['.##/###', '.#/##/.#', '##/#.'] }, breaks: 'Laying the frame of a piece on the empty cell. A and B begin with a hole, and their wood would miss this cell.', catches: ['Puts the corner of the frame on the empty cell'] },
    { name: 'Holes in every frame', in: { height: 4, width: 4, pieces: ['.#/##', '###/.#.', '##/##/.#', '.#/##/.#'] }, breaks: 'Moving a piece down instead of to the left when its first row begins with a hole. The empty cell would stay empty.', catches: ['Puts the corner of the frame on the empty cell'] },
    { name: 'Two alike and a hook', in: { height: 4, width: 3, pieces: ['###/.#.', '.#/.#/##', '###/.#.'] }, breaks: 'Striking out both twins when one of them is used. A and C are equal, and both have to lie in the box.', catches: ['Puts the corner of the frame on the empty cell'] },
    { name: 'One cell too many', in: { height: 2, width: 3, pieces: ['##/##', '##', '#'] }, breaks: 'Stopping as soon as the box is full. Then the single cell is still on the table, but every piece has to be used.', catches: ['Forgets the pieces that are left over'] },
    { name: 'A whole piece too many', in: { height: 2, width: 4, pieces: ['####', '####', '#./##'] }, breaks: 'Returning the full box without a look at the table. C is left over, so there is no filling with all three.', catches: ['Forgets the pieces that are left over'] },
    { name: 'One cell too few', in: { height: 2, width: 3, pieces: ['##/##', '#'] }, breaks: 'Stopping as soon as all pieces lie in the box. One cell is still empty.', catches: ['Accepts a box with a gap'] },
    { name: 'One piece twice would do', in: { height: 2, width: 3, pieces: ['#./##', '###'] }, breaks: 'Not marking a piece as used. Two corners would fill this box, but there is only one of them.', catches: ['Uses a piece more than once'] },
    { name: 'Nine pieces, six by six', make: () => ({ height: 6, width: 6, pieces: ['#', '#/#', '#/#/#', '##/##/#.', '##/#./##', '.#/##/.#/.#', '.#./###/.#.', '..#/.##/##.', '#./##/##'] }), breaks: 'Losing the way in the largest box. A filling exists, but many boxes are nearly full before one of them works out.' },
    { name: 'Nine equal pieces', make: () => ({ height: 6, width: 6, pieces: Array(9).fill('##/#./#.') }), want: () => [], breaks: 'Trying equal pieces one after the other. They cannot fill the box, and every dead end comes up again with other letters.', catches: ['piece-by-piece'] },
    { name: 'Nine pieces that never fit', make: () => ({ height: 6, width: 6, pieces: ['##', '##/##', '#/#/#/#', '.#./###/.#.', '###/..#', '#./#./##', '###/..#', '###/##.', '.##/##.'] }), want: () => [], breaks: 'Noticing too late that a cell cannot be covered any more. Only when all tries have failed is it certain that there is no way.', catches: ['piece-by-piece'] },
  ],
  random: (r) => small(r),
  approaches: [{ code: { js: `
function spotsOf(piece, height, width) {
  let cells = [];
  piece.split('/').forEach((row, r) => {
    for (let c = 0; c < row.length; c++) if (row[c] === '#') cells.push([r, c]);
  });
  const spots = new Map();
  for (let turn = 0; turn < 8; turn++) {
    cells = cells.map(([r, c]) => [c, -r]);           // a quarter turn
    if (turn === 4) cells = cells.map(([r, c]) => [r, -c]);   // the other side up
    const top = Math.min(...cells.map((x) => x[0]));
    const left = Math.min(...cells.map((x) => x[1]));
    for (let down = 0; down < height; down++) {
      for (let right = 0; right < width; right++) {
        const spot = cells.map(([r, c]) => [r - top + down, c - left + right]);
        if (spot.some(([r, c]) => r >= height || c >= width)) continue;
        const numbers = spot.map(([r, c]) => r * width + c).sort((a, b) => a - b);
        spots.set(numbers.join(), numbers);
      }
    }
  }
  return spots;
}

function packBox(height, width, pieces) {
  const area = height * width, board = Array(area).fill('');
  if (pieces.join('').split('#').length - 1 !== area) return [];   //@ count short
  const spots = pieces.map((piece) => spotsOf(piece, height, width));   //@ spots
  const names = spots.map((x) => [...x.keys()].sort().join(' '));
  const kind = names.map((x) => names.indexOf(x));    // equal pieces get one number
  const first = spots.map((x) => board.map((_, cell) =>   //@ spots
    [...x.values()].filter((spot) => spot[0] === cell)));   //@ spots
  const used = pieces.map(() => false);

  function fill(cell) {
    while (cell < area && board[cell]) cell++;        //@ skip
    if (cell === area) return true;                   //@ full
    const tried = new Set();
    for (let p = 0; p < pieces.length; p++) {         //@ pick
      if (used[p] || tried.has(kind[p])) continue;    //@ pick
      tried.add(kind[p]);
      for (const spot of first[p][cell]) {            //@ try
        if (spot.some((c) => board[c])) continue;     //@ try
        for (const c of spot) board[c] = String.fromCharCode(65 + p);   //@ put
        used[p] = true;                               //@ put
        if (fill(cell + 1)) return true;
        for (const c of spot) board[c] = '';          //@ back
        used[p] = false;                              //@ back
      }
    }
    return false;                                     //@ stuck
  }

  if (!fill(0)) return [];                            //@ none
  return board.join('').match(new RegExp('.{' + width + '}', 'g'));   //@ end
}
` } }],
}
