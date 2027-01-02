// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const onesOf = (row) => row.flatMap((v, c) => (v ? [c] : []))
const fitsAll = (table, order) => table.every((row) => { const at = order.flatMap((c, k) => (row[c] ? [k] : [])); return !at.length || at.at(-1) - at[0] === at.length - 1 })
const rightOrder = (table, order) => Array.isArray(order) && order.length === table[0].length && new Set(order).size === order.length && order.every((c) => Number.isInteger(c) && c >= 0 && c < order.length) && fitsAll(table, order)
function hidden(r, high, wide, low, top) {
  const order = r.shuffle(range(0, wide))
  return range(0, high).map(() => { const size = r.int(low, Math.max(low, top)), from = r.int(0, Math.max(0, wide - size)), row = new Array(wide).fill(0); for (const c of order.slice(from, from + size)) row[c] = 1; return row })
}
const rowsOf = (wide, sets) => sets.map((set) => { const row = new Array(wide).fill(0); for (const c of set) row[c] = 1; return row })
const chain = (n) => { const step = [7919, 7907, 7901].find((p) => n % p) ?? 1; return rowsOf(n, range(0, n).map((i) => (i ? [((i - 1) * step) % n, (i * step) % n] : [0]))) }
function blocks(r, n) {
  const size = Math.max(3, Math.floor(Math.sqrt(n))), count = Math.max(1, Math.floor((n - 1) / (size - 1))), order = r.shuffle(range(1, n)), middle = (count >> 1) * (size - 1) + (size >> 1)
  order.splice(middle, 0, 0)
  return rowsOf(n, range(0, n).map((i) => { const from = i < count ? i : r.int(0, count - 1), to = i < count ? i : r.int(from, count - 1); return order.slice(from * (size - 1), (to + 1) * (size - 1) + 1) }))
}
export default {
  level: 'very hard',
  sections: ['sorting', 'tree-techniques'],
  call: {
    name: 'orderColumns',
    takes: { table: { type: 'int[][]', label: 'Table', min: 0, max: 1, least: 1, upTo: 300, most: 7 } },
    gives: 'int[]',
    valid({ table }) {
      if (!table[0].length || table.some((row) => row.length !== table[0].length)) return 'All rows need the same length, at least 1.'
      if (table[0].length > 300) return 'The table may have up to 300 columns.'
    },
  },
  same: (got, want, { table }) => (want.length ? rightOrder(table, got) : Array.isArray(got) && got.length === 0),
  examples: [
    { in: { table: [[1, 1, 1, 0, 0, 0], [0, 1, 0, 0, 1, 1], [1, 1, 1, 0, 1, 0], [1, 1, 0, 0, 1, 0], [1, 1, 1, 1, 0, 0]] }, out: [5, 4, 1, 0, 2, 3], why: 'Reader 0 finds the books 1, 0 and 2 side by side, reader 1 finds 5, 4 and 1, and the others find theirs as well. Read from right to left, the order is right too.' },
    { in: { table: [[1, 1, 0, 0], [0, 1, 1, 0], [1, 0, 1, 1]] }, out: [], why: 'Book 1 has to stand next to 0 and next to 2, so it stands between them. Then reader 2, who needs 0 and 2 but not 1, always finds a gap.' },
    { in: { table: [[0, 0, 1], [0, 0, 0]] }, out: [0, 1, 2], why: 'A single book is always together, and a reader without a wish is always content. So each order is right.' },
  ],
  hidden: [
    { name: 'A single book', in: { table: [[1], [0]] }, breaks: 'A table with one column. There is only one order, and it is right.' },
    { name: 'A single reader', in: { table: [[1, 0, 0, 1]] }, breaks: 'A table with one row. Its two books only have to come together.' },
    { name: 'Everybody wants everything', in: { table: [[1, 1, 1], [1, 1, 1]] }, breaks: 'Rows full of ones. They forbid nothing.' },
    { name: 'A ring of four readers', in: { table: rowsOf(5, [[0, 1], [1, 2], [2, 3], [3, 0]]) }, breaks: 'Looking only at two rows at a time. Any three of these readers can be served, but all four form a ring.', catches: ['Never says that there is no order'] },
    { name: 'One book with three neighbours', in: { table: rowsOf(4, [[0, 1], [0, 2], [0, 3]]) }, breaks: 'A book has only two sides. The third reader finds no free place next to it.', catches: ['Never says that there is no order'] },
    { name: 'A bar that has to be turned', in: { table: rowsOf(7, [[0, 1], [1, 2], [3, 4], [4, 5], [0, 5], [3, 6]]) }, breaks: 'Two bars that meet with the wrong ends. Turning one of them round brings the ends together.', catches: ['Never turns a bar round', 'Opens both rims the same way'] },
    { name: 'A bar that must not be mixed', in: { table: rowsOf(6, [[0, 1, 2], [2, 3, 4], [1, 2, 3], [0, 1], [4, 5]]) }, breaks: 'Forgetting what earlier rows have fixed. A later row must not pull them apart again.', catches: ['Mixes the branches of a bar as well'] },
    { name: 'Bunches in bunches', in: { table: rowsOf(7, [[6, 2, 4, 0, 5], [2, 4, 0], [4, 0], [5, 6], [0, 2], [6, 1]]) }, breaks: 'Opening the whole tree for a row that concerns only a small branch. Then the rest is fixed without need.', catches: ['Always begins at the root'] },
    { name: 'Same columns twice', in: { table: [[1, 0, 1, 0, 0], [1, 0, 1, 1, 0], [0, 1, 0, 1, 0]] }, breaks: 'Equal columns. Books 0 and 2 may change places, and both orders are right.' },
    { name: 'By chance, forty books', size: 40, make: (r, n) => ({ table: hidden(r, n, n, 2, 8) }), breaks: 'Sorting by a rule of thumb. In a shelf of this length it goes wrong somewhere.', catches: ['Sorts the columns as binary numbers', 'Puts the most similar column next'] },
    { name: 'Largest size, short lists', size: 300, make: (r, n) => ({ table: hidden(r, n, n, 2, 9) }), breaks: 'Greedy rules for the next book. Somewhere among 300 books, the most similar one is the wrong one.', catches: ['Puts the most similar column next', 'Sorts the columns as binary numbers'] },
    { name: 'Largest size, a long chain', size: 300, make: 'worst', breaks: 'Building a new tree for each row. The bar gets longer by one book each time, until it holds all 300.' },
    { name: 'Largest size, blocks in a row', size: 300, make: (r, n) => ({ table: blocks(r, n) }), breaks: 'Trying one order after the other. Who begins inside a block in the middle has lost already, but sees it only when the block is almost full.', catches: ['try-order-after-order'] },
    { name: 'Largest size, long lists', size: 300, make: (r, n) => ({ table: hidden(r, n, n, Math.ceil(n / 4), Math.ceil(n / 2)) }), breaks: 'Rows that overlap with almost all others. Each of them opens branches on both sides.', catches: ['try-order-after-order'] },
    { name: 'Largest size, the last reader spoils it', size: 300, make: (r, n) => { const table = hidden(r, n, n, 2, 9), last = table[n - 1].fill(0); const ring = onesOf(table[0]); table[1].fill(0); table[2].fill(0); const out = range(0, n).find((c) => !ring.includes(c)); table[1][ring[0]] = table[1][out] = 1; last[ring[1]] = last[out] = 1; table[0].fill(0); table[0][ring[0]] = table[0][ring[1]] = 1; return { table } }, breaks: 'An order that seems to work until the last row. It closes a ring, so there is none at all.', catches: ['try-order-after-order', 'Never says that there is no order'] },
  ],
  random(r) {
    const wide = r.int(1, 7), high = r.int(1, 6), table = hidden(r, high, wide, Math.min(wide, r.int(1, 2)), Math.max(1, wide - r.int(1, 2)))
    for (let k = r.pick([0, 0, 1, 2]); k > 0; k--) { const row = r.int(0, high - 1), c = r.int(0, wide - 1); table[row][c] = 1 - table[row][c] }
    return { table }
  },
  worst: (n) => ({ table: chain(n) }),
  approaches: [{ code: { js: `
function orderColumns(table) {
  const branch = (kids, tone, bar) => ({ kids, tone, bar, column: -1 });

  // 0: only zeros below, 2: only ones, 1: both.
  function paint(node, row) {
    if (node.column >= 0) return (node.tone = 2 * row[node.column]);
    const tones = new Set(node.kids.map((kid) => paint(kid, row)));                  //@ paint
    return (node.tone = tones.size === 1 ? [...tones][0] : 1);                       //@ paint
  }
  // Those of one tone, if not mixed as a single branch.
  function branches(node, tone) {
    const kids = node.kids.filter((kid) => kid.tone === tone);
    return kids.length < 2 || tone === 1 ? kids : [branch(kids, tone, false)];
  }
  // The parts of a mixed branch: zeros left, ones right.
  function unfold(node, turned) {
    if (node.tone !== 1) return [node];
    let kids = [...node.kids];
    if (!node.bar) kids = [0, 1, 2].flatMap((tone) => branches(node, tone));
    else if (kids[0].tone > kids.at(-1).tone) kids.reverse();
    const parts = kids.flatMap((kid) => unfold(kid, false));
    return turned ? parts.reverse() : parts;
  }

  const root = branch([], 0, false);
  table[0].forEach((_, column) => root.kids.push({ ...branch([], 0, false), column }));
  for (const row of table) {
    paint(root, row);                    //@ paint
    let top = root, lit;                 //@ top
    for (;;) {                           // down to the lowest node above all ones
      lit = top.kids.flatMap((kid, k) => (kid.tone ? [k] : []));                     //@ top
      if (lit.length !== 1) break;
      top = top.kids[lit[0]];
    }
    if (top.tone !== 1) continue;        // they stand together already
    let { kids } = top, low = lit[0];
    if (!top.bar) {
      const mixed = branches(top, 1);
      kids = [...mixed.slice(0, 1), ...branches(top, 2), ...mixed.slice(1)];
      low = 0;
    }
    const parts = kids.flatMap((kid, k) => unfold(kid, k > low));                    //@ open
    const zeros = top.kids.filter((kid) => kid.tone === 0);
    if (parts.length === 1) {
      top.kids = [...zeros, ...parts];   //@ bunch
    } else if (top.bar || !zeros.length) {
      top.kids = parts;                  //@ whole
      top.bar = true;                    //@ whole
    } else {
      top.kids = [...zeros, branch(parts, 0, true)];         //@ part
    }
    let runs = 0, last = 0;              // how often do ones begin?
    for (const { tone } of parts) {
      if (tone > last) runs++;
      last = tone;
    }
    if (runs !== 1) return [];           //@ none
  }

  const order = [];
  (function read(node) {
    if (node.column >= 0) order.push(node.column);           //@ read
    node.kids.forEach(read);             //@ read
  })(root);
  return order;
}
` } }],
}
