// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const freeOf = (tray) => tray.flatMap((row, r) => [...row].flatMap((x, c) => (x === '.' ? [8 * r + c] : [])))
function areasOf(cells) {
  const left = new Set(cells), out = []
  for (const first of cells) {
    if (!left.delete(first)) continue
    const area = [first]
    for (const f of area) for (const g of [f + 1, f - 1, f + 8, f - 8]) if (left.delete(g)) area.push(g)
    out.push(area.sort((a, b) => a - b))
  }
  return out
}
const two = (f) => [f >> 3, f & 7]
function thin(r, rows, most) {
  for (;;) {
    const big = areasOf(freeOf(rows.map((x) => x.join('')))).find((a) => a.length > most)
    if (!big) return rows.map((x) => x.join(''))
    const [y, x] = two(r.pick(big))
    rows[y][x] = '#'
  }
}
export default {
  level: 'very hard',
  sections: ['matrices', 'bits'],
  call: {
    name: 'firstBar',
    takes: { tray: { type: 'string[]', label: 'Rows of the tray', letters: '.#', lettersSay: 'only . for a free field and # for a closed one', least: 1, upTo: 7, most: 7 } },
    gives: 'int[]',
    valid({ tray }) {
      if (!tray[0].length || tray[0].length > 7 || tray.some((row) => row.length !== tray[0].length)) return 'All rows need the same length, from 1 to 7.'
      if (areasOf(freeOf(tray)).some((a) => a.length > 21)) return 'At most 21 free fields may hang together.'
    },
  },
  examples: [
    { in: { tray: ['..###.', '.####.', '##..#.', '##..#.'] }, out: [0, 5, 1, 5], why: 'After it two fields are left on the right, as good as the three on the left: one bar fits into each. In the square two bars fit, whoever begins there. So your sister runs out of places first.' },
    { in: { tray: ['..#..', '.###.'] }, out: [], why: 'Both corners take one bar each. You lay the first one and your sister the second one.' },
    { in: { tray: ['...', '...'] }, out: [0, 0, 1, 0], why: 'A square of four fields is left, and there two more bars fit in any case. Another first bar, like the one on 0,0 and 0,1, leaves your sister a choice that wins.' },
  ],
  hidden: [
    { name: 'One free field', in: { tray: ['.'] }, breaks: 'Taking for granted that something fits. One field is too little for a bar, so you have lost at once.' },
    { name: 'Three areas that all win', in: { tray: ['..#..', '####.', '...##'] }, breaks: 'Halving the number of free fields. Four bars would fit into 8 fields, but each of the three areas takes exactly one, so the first bar wins.', catches: ['Counts how many bars fit', 'Adds the numbers of the areas'] },
    { name: 'A row of five', in: { tray: ['.....'] }, breaks: 'Counting the free fields. Two bars fit in any case, wherever the first one lies, so you lose.' },
    { name: 'A row of four and a row of three', in: { tray: ['....#', '#####', '...##'] }, breaks: 'Playing in the row of four alone. The bar in its middle leaves nothing there, but then your sister takes the row of three.', catches: ['Plays in one area and forgets the others', 'Adds the numbers of the areas'] },
    { name: 'As many fields, another shape', in: { tray: ['..#.', '..#.', '###.', '###.'] }, breaks: 'Treating areas with the same number of fields alike. The square is worth 0 and the column 2, though both have four fields.', catches: ['Names an area by its number of fields'] },
    { name: 'A square with a tail', in: { tray: ['...#.', '..##.', '####.', '####.'] }, breaks: 'Knowing only whether an area is won. A bar in the square with the tail leaves a won area beside the won column, but 1 and 2 do not cancel out.', catches: ['Asks each area only whether it is won', 'Takes one more than the largest number', 'Counts how many bars fit'] },
    { name: 'Three different areas', in: { tray: ['.#...', '.####', '..##.', '###..', '####.'] }, breaks: 'Adding the numbers of the areas. The row and the area at the right edge are both worth 1 and cancel out, so only the first area has to become 0.', catches: ['Adds the numbers of the areas', 'Names an area by its number of fields'] },
    { name: 'The same shape, turned', in: { tray: ['.#...', '.###.', '..###'] }, breaks: 'Looking for a bar in one area alone. The second area is the first one turned, so your sister copies every bar, and you lose.', catches: ['Plays in one area and forgets the others'] },
    { name: 'Right before down', in: { tray: ['..', '.#'] }, breaks: 'Trying the bar downwards before the one to the right. Both bars win here, and the one to the right comes first.' },
    { name: 'An area with a large number', in: { tray: ['..#.#.#', '#...##.', '######.', '#......', '##..###', '##.####', '##.#..#'] }, breaks: 'Taking for granted that the numbers end at 3. The largest area can leave each of 0, 1, 2 and 3 behind, so it is worth 4.' },
    { name: 'A tray of middle size', size: 20, make: (r, n) => ({ tray: thin(r, upTo(4).map(() => [...'.....'.slice(0, Math.max(2, Math.min(5, n >> 2)))]), 18) }), breaks: 'Trying every order of the bars without keeping anything. In a tray of 4 by 5 fields the same picture comes back thousands of times.' },
    { name: 'Two rooms of three rows', size: 49, make: (r, n) => { const w = Math.max(2, Math.min(7, Math.ceil(n / 7))); return { tray: ['.'.repeat(w), '.'.repeat(w), '.'.repeat(w), '#'.repeat(w), '.'.repeat(w), '.'.repeat(w), '.'.repeat(w)] } }, want: () => [], breaks: 'Judging the tray as a whole. Every state of the upper room comes with every state of the lower one, and both rooms are the same.', catches: ['whole-tray'] },
    { name: 'A large room and a long way round', size: 49, make: (r, n) => { const w = Math.max(3, Math.min(7, Math.ceil(n / 7))), cut = (text) => text.slice(7 - w); return { tray: ['##..##.', '.....#.', '.....#.', '.....#.', '#....#.', '######.', '.......'].map(cut) } }, breaks: 'Any way that keeps whole trays in mind. The room has 21 fields and the way round it 13, and both are free to change at the same time.', catches: ['whole-tray'] },
    { name: 'Most fields, closed by chance', size: 49, make: (r, n) => { const w = Math.max(2, Math.min(7, Math.ceil(n / 7))); return { tray: thin(r, upTo(7).map(() => r.list(w, () => (r.chance(0.13) ? '#' : '.'))), 16) } }, breaks: 'Looking at the whole tray for every bar. The closed fields cut it into rooms, and every room can be judged by itself.', near: ['whole-tray'] },
  ],
  random: (r, n) => {
    const w = n ? Math.max(1, Math.min(7, Math.ceil(n / 7))) : r.int(1, 5), h = n ? 7 : r.int(1, w > 3 ? 3 : 4), open = r.pick([0.6, 0.75, 0.9])
    return { tray: thin(r, upTo(h).map(() => r.list(w, () => (r.chance(open) ? '.' : '#'))), n ? 16 : 11) }
  },
  worst: (n) => { const w = Math.max(1, Math.min(7, Math.ceil(n / 7))); return { tray: upTo(7).map((i) => (i === 3 ? '#' : '.').repeat(w)) } },
  approaches: [{ code: { js: `
const LEFT = 0x0101010101010101n;   // the first field of each row

function firstBar(tray) {
  let free = 0n;
  tray.forEach((row, r) => [...row].forEach((x, c) => {
    if (x === '.') free |= 1n << BigInt(8 * r + c);
  }));
  const ONE = Array.from({ length: 65 }, (_, i) => 1n << BigInt(i));
  const boards = new Map(), shapes = new Map();

  function alike(area) {
    const cells = [];
    for (let i = 0; i < 56; i++) if (area & ONE[i]) cells.push([i >> 3, i & 7]);
    let h = 0, w = 0, best = area;
    for (const [r, c] of cells) {
      h = Math.max(h, r);
      w = Math.max(w, c);
    }
    for (let k = 0; k < 8; k++) {
      let look = 0n;
      for (const cell of cells) {
        const r = k & 1 ? h - cell[0] : cell[0], c = k & 2 ? w - cell[1] : cell[1];
        look |= ONE[k & 4 ? 8 * c + r : 8 * r + c];
      }
      if (look < best) best = look;
    }
    return best;
  }

  function worth(board) {
    if (boards.has(board)) return boards.get(board);
    let total = 0;
    for (let rest = board; rest;) {
      let area = 0n, more = rest & -rest;
      while (more !== area) {   // grow from one field
        area = more;
        more = (area | area << 1n | area >> 1n | area << 8n | area >> 8n) & rest;
      }
      rest ^= area;
      if (area & (area - 1n)) total ^= shape(area);   //@ cut
    }
    boards.set(board, total);
    return total;
  }

  function shape(area) {
    while (!(area & 255n)) area >>= 8n;
    while (!(area & LEFT)) area >>= 1n;
    if (shapes.has(area)) return shapes.get(area);   //@ look
    const name = alike(area);
    if (!shapes.has(name)) {
      let near = 0, number = 0;
      for (const step of [1, 8]) {
        for (let i = 0; i < 56; i++) {
          const bar = ONE[i] | ONE[i + step];
          if ((name & bar) === bar) near |= 1 << worth(name ^ bar);
        }
      }
      while (near >> number & 1) number++;
      shapes.set(name, number);                      //@ missing
    }
    shapes.set(area, shapes.get(name));
    return shapes.get(name);
  }

  for (let i = 0; i < 56; i++) {
    for (const step of [1, 8]) {
      const bar = ONE[i] | ONE[i + step], j = i + step;
      if ((free & bar) === bar && worth(free ^ bar) === 0) {   //@ try
        return [i >> 3, i & 7, j >> 3, j & 7];       //@ found
      }
    }
  }
  return [];                                         //@ none
}
` } }],
}
