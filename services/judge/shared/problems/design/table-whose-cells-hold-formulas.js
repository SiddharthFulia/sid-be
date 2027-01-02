// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const PART = '(c?(0|[1-9]\\d*))'
const FORMULA = new RegExp(`^${PART}(\\+${PART}){0,7}$`)
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const list = (items, word = 'and') => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${word} ${items.at(-1)}`)
const QUICK = `
const MOD = 1000000007;

class Table {
  constructor(cells) {
    const lists = () => Array.from({ length: cells }, () => []);
    this.value = Array(cells).fill(0);                      //@ begin
    this.plain = Array(cells).fill(0);     // sum of the numbers in a formula
    this.named = lists();                  // cells named in a formula
    this.users = lists().map(() => new Set());              //@ begin
  }
  walk(cell, seen, order) {
    seen.add(cell);                                         //@ walk
    for (const user of this.users[cell]) {                  //@ walk
      if (!seen.has(user)) this.walk(user, seen, order);    //@ walk
    }
    order.push(cell);                                       //@ walk
  }
  write(cell, text) {
    const named = [], seen = new Set(), order = [];
    let plain = 0;
    for (const part of text.split('+')) {                   //@ parse
      if (part[0] === 'c') named.push(Number(part.slice(1)));   //@ parse
      else plain += Number(part);                           //@ parse
    }
    this.walk(cell, seen, order);
    if (named.some((other) => seen.has(other))) return false;   //@ refuse
    for (const other of this.named[cell]) this.users[other].delete(cell);   //@ arrows
    for (const other of named) this.users[other].add(cell);                 //@ arrows
    this.named[cell] = named;
    this.plain[cell] = plain;
    for (const c of order.reverse()) {                      //@ again
      let sum = this.plain[c];                              //@ again
      for (const other of this.named[c]) sum += this.value[other];   //@ again
      this.value[c] = sum % MOD;                            //@ again
    }
    return true;
  }
  read(cell) {
    return this.value[cell];                                //@ read
  }
}
`
export default {
  level: 'hard',
  sections: ['graph-search'],
  call: {
    kind: 'class',
    name: 'Table',
    takes: {
      cells: { type: 'int', label: 'Cells in the table', min: 1, max: 1000, most: 6 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 999, least: 1, upTo: 100000, most: 10 },
    },
    does: { write: { takes: { cell: 'int', text: 'string' }, gives: 'bool' }, read: { takes: { cell: 'int' }, gives: 'int' } },
    valid({ cells, calls }) {
      if (calls.some(([, cell]) => cell >= cells)) return `The cells go from 0 to ${cells - 1}.`
      let writes = 0
      for (const [verb, , text] of calls) {
        if (verb !== 'write') continue
        writes++
        if (!FORMULA.test(text)) return 'A formula has 1 to 8 parts with + between them, such as c3+c5+7, and no spaces.'
        if (text.split('+').some((p) => (p[0] === 'c' ? Number(p.slice(1)) >= cells : Number(p) > 1000000000))) return `A formula names cells from c0 to c${cells - 1} and numbers up to 1,000,000,000.`
      }
      if (writes > 2000) return 'At most 2,000 formulas are written.'
    },
  },
  examples: [
    { in: { cells: 4, calls: [['write', 0, '4'], ['write', 1, 'c0+3'], ['write', 2, 'c0+c1+c1'], ['read', 2], ['write', 0, 'c2+1'], ['read', 0], ['write', 0, '10'], ['read', 2], ['write', 1, '6'], ['read', 2]] }, out: [true, true, true, 18, false, 4, true, 36, true, 22], why: '`c1` is 7, so `c2` is 4 + 7 + 7 = 18. `c0` must not use `c2`, because `c2` needs `c0`, and it keeps its 4. With 10 in `c0`, `c1` becomes 13 and `c2` 36. At last `c1` is a plain 6, and `c2` is 10 + 6 + 6.' },
    { in: { cells: 5, calls: [['write', 3, 'c1+c4'], ['write', 4, 'c1+2'], ['write', 1, '5'], ['read', 3], ['write', 4, 'c3'], ['write', 3, '8'], ['write', 4, 'c3'], ['read', 4]] }, out: [true, true, true, 12, false, true, true, 8], why: '`c3` is 5 + 7 = 12. `c4` must not use `c3` as long as `c3` uses `c4`. Once `c3` is a plain 8, the same formula is fine.' },
  ],
  hidden: [
    { name: 'Nothing was ever written', in: { cells: 1, calls: [['read', 0]] }, breaks: 'A cell without a formula. It holds 0.' },
    { name: 'Two ways of different length', in: { cells: 6, calls: [['write', 5, 'c1+c4'], ['write', 4, 'c3'], ['write', 3, 'c1'], ['write', 1, '7'], ['read', 5]] }, breaks: 'Working out c5 as soon as c1 changes. It is next to c1, but it also waits for c3 and c4.', catches: ['Works cells out by their distance'] },
    { name: 'A cell twice in one sum', in: { cells: 3, calls: [['write', 2, 'c0+c0+1+c0'], ['write', 0, '5'], ['read', 2], ['write', 2, '0'], ['write', 0, 'c2'], ['read', 0]] }, breaks: 'Keeping the named cells as a set for the sum as well. 5 + 5 + 1 + 5 is 16.', catches: ['Counts a cell named twice only once'] },
    { name: 'The old formula is gone', in: { cells: 3, calls: [['write', 1, 'c2+c2'], ['write', 1, '4'], ['write', 2, 'c1+1'], ['read', 2], ['read', 1]] }, breaks: 'Leaving the arrows of the old formula in place. c1 does not use c2 any more, so there is no circle.', catches: ['Leaves the old arrows in place'] },
    { name: 'A circle over four cells', in: { cells: 8, calls: [['write', 1, 'c0'], ['write', 2, 'c1'], ['write', 3, 'c2'], ['write', 0, '6+c3'], ['read', 3], ['write', 0, '6'], ['read', 3]] }, breaks: 'Looking for a circle only between two cells. Here it leads from c0 over c1, c2 and c3.', catches: ['Looks only one step far for a circle'] },
    { name: 'Names itself', in: { cells: 2, calls: [['write', 1, '3'], ['write', 1, 'c1+1'], ['read', 1], ['write', 0, 'c0'], ['read', 0]] }, breaks: 'Forgetting the cell itself. c1+1 in c1 is no counter but the shortest circle.' },
    { name: 'A refused formula leaves no trace', in: { cells: 5, calls: [['write', 0, 'c1'], ['write', 2, 'c0'], ['write', 0, 'c3+c2'], ['write', 3, '50'], ['write', 1, '8'], ['read', 2]] }, breaks: 'Storing the new formula before the check. c0 is still c1, and it still has to follow it.', catches: ['Keeps a formula that was refused'] },
    { name: 'The largest numbers', in: { cells: 1000, calls: [['write', 999, '1000000000+1000000000+c0'], ['write', 0, 'c999'], ['write', 7, 'c999+c999+c999+c999+c999+c999+c999+c999'], ['read', 7]] }, breaks: 'Adding in 32 bits. 2,000,000,000 is a remainder of 999,999,993, and eight of those are almost 8 billion.' },
    { name: 'Each cell twice the one before', size: 60, make: (r, n) => ({ cells: n, calls: [['write', 0, '1'], ...range(1, n).map((i) => ['write', i, `c${i - 1}+c${i - 1}`]), ['read', n - 1], ['write', n >> 1, `c${n - 1}+1`], ['write', 0, '3'], ['read', n - 1]] }), breaks: 'Working a cell out once for every way that leads to it. In the last one that would be more than 10^17 times.', catches: ['Works out only the cell that was written', 'Looks only one step far for a circle', 'Keeps a formula that was refused'] },
    { name: 'A thousand calls, by chance', size: 1000, make: 'random', breaks: 'Any slip that shows only when formulas are replaced again and again, and when circles are refused in between.', catches: ['Works out only the cell that was written', 'Works cells out by their distance', 'Counts a cell named twice only once', 'Leaves the old arrows in place', 'Looks only one step far for a circle', 'Keeps a formula that was refused'] },
    { name: 'Largest size, read again and again', size: 100000, make: 'worst', breaks: 'Working out the last cell from scratch each time. It is built on all 1,000 cells with 8,000 parts.', catches: ['texts-only'] },
    { name: 'Largest size, changes at the bottom', size: 100000, make: (r, n) => ({ cells: 1000, calls: [...r.shuffle(range(1, 1000)).map((i) => ['write', i, `c${i - 1}+c${r.int(0, i - 1)}+${r.int(0, 1000000000)}`]), ...r.list(n - 999, (i) => (i % 98 === 0 && i < 98 * 1001 ? ['write', i % 196 ? r.int(1, 999) : 0, String(r.int(0, 99))] : ['read', r.int(700, 999)]))] }), breaks: 'Working out from scratch, and also a walk that is not made for 1,000 cells in one chain.', catches: ['texts-only'] },
  ],
  random(r, n = r.int(6, 9)) {
    const small = n <= 10, cells = small ? r.int(3, 5) : 40
    const part = (cell) => (r.chance(small ? 0.75 : 0.85) ? `c${r.chance(small ? 0.25 : 0.1) ? r.int(0, cells - 1) : r.int(0, Math.max(0, cell - 1))}` : String(r.int(0, 20)))
    return { cells, calls: r.list(n, (i) => {
      const cell = r.int(0, cells - 1)
      return i === n - 1 || r.chance(0.35) ? ['read', r.int(cells >> 1, cells - 1)] : ['write', cell, r.list(r.int(1, 3), () => part(cell)).join('+')]
    }) }
  },
  worst(n) {
    const cells = Math.min(1000, Math.max(2, n >> 2))
    return { cells, calls: range(0, n).map((i) => (i < cells ? ['write', i, i ? range(1, 9).map((d) => `c${Math.max(0, i - d)}`).join('+') : '1'] : ['read', cells - 1])) }
  },
  approaches: [{ code: { js: QUICK } }],
}
