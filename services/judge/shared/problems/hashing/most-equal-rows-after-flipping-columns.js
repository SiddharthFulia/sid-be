// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const join = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : `${list[0]}`)
const flipped = (row) => [...row].map((x) => (x === '0' ? '1' : '0')).join('')
const bulbs = (r, c) => r.word(c, '01')
const either = (r, row) => (r.chance(0.5) ? row : flipped(row))
const turnAt = (row, c) => row.slice(0, c) + (row[c] === '0' ? '1' : '0') + row.slice(c + 1)
function bySorting({ rows }) {
  const changes = rows.map((row) => { let out = ''; for (let c = 1; c < row.length; c++) out += row[c] === row[c - 1] ? '.' : '|'; return out }).sort()
  let best = 0, run = 0
  for (let i = 0; i < changes.length; i++) { run = i && changes[i] === changes[i - 1] ? run + 1 : 1; best = Math.max(best, run) }
  return best
}
const LONG = 20000, WIDE = 100
export default {
  level: 'medium',
  sections: ['matrices'],
  call: {
    name: 'mostPlainRows',
    takes: { rows: { type: 'string[]', label: 'Rows of bulbs', letters: '01', lettersSay: 'only 0 for off and 1 for on', least: 1, upTo: LONG, most: 8 } },
    gives: 'int',
    valid: ({ rows }) => {
      if (rows.some((row) => row.length !== rows[0].length)) return 'All rows need the same number of bulbs.'
      if (rows[0].length < 1 || rows[0].length > WIDE) return 'A row has 1 to 100 bulbs.'
    },
  },
  examples: [
    { in: { rows: ['0110', '1011', '1001', '0110', '0011', '1001'] }, out: 4, why: 'Flip the two columns in the middle. Then the first and the fourth row are all off, and the third and the last one are all on.' },
    { in: { rows: ['0100', '1011', '1111', '0000'] }, out: 2, why: 'Without any switch the last two rows are plain. With the switch of column 1, counted from 0, the first two are plain instead. All four at once never work.' },
    { in: { rows: ['1', '0', '1'] }, out: 3, why: 'With a single bulb every row is plain, on or off.' },
  ],
  hidden: [
    { name: 'One bulb', in: { rows: ['0'] }, breaks: 'Taking 0 for the answer. A single bulb is a plain row.' },
    { name: 'Rows and their opposites', in: { rows: ['100', '011', '100'] }, breaks: 'Keeping opposite rows apart. With one switch all three rows are plain, one of them on and two off.', catches: ['Takes opposite rows for different', 'Counts only rows that are plain already'] },
    { name: 'No two alike', in: { rows: ['000', '001', '010', '011'] }, breaks: 'Comparing how many bulbs are on. Two of the rows have one bulb on, but never become plain together.', catches: ['Compares only how many bulbs are on'] },
    { name: 'Two plain, three better', in: { rows: ['0000', '0101', '1111', '1010', '0101'] }, breaks: 'Leaving the switches alone. Two rows are plain at the start, but with two switches it can be three others.', catches: ['Counts only rows that are plain already', 'Flips one column at most', 'Counts only neighbouring rows'] },
    { name: 'Two bulbs on in each row', in: { rows: ['0011', '0101', '0110', '1001'] }, breaks: 'Comparing how many bulbs are on. Each row has two, but only the last two rows are opposites.', catches: ['Compares only how many bulbs are on'] },
    { name: 'The last bulb', size: 60, make: (r, n) => { const c = Math.min(n, WIDE) - 2; return { rows: ['0' + '0'.repeat(c) + '0', '0' + '0'.repeat(c) + '1', '1' + '0'.repeat(c) + '0', '1' + '0'.repeat(c) + '1'] } }, breaks: 'Reading a row as a number. With 60 bulbs the last one is rounded away in JavaScript.', catches: ['Reads a row as one number'] },
    { name: 'A hundred bulbs', size: 100, make: (r, n) => { const long = '01'.repeat(50).slice(0, Math.min(n, WIDE) - 4); const rows = ['0001', '0000', '0001', '0111', '0010'].map((end) => '0' + long.slice(1) + end); return { rows: [...rows, turnAt(rows[0], 1)] } }, breaks: 'Reading a row as a number. 100 bulbs are too many even for 64 bits.', catches: ['Reads a row as one number'] },
    { name: 'Seventy columns', size: 70, make: (r, n) => { const long = '1'.repeat(Math.min(n, WIDE) - 2); return { rows: ['00' + long, '01' + long, '00' + long, '10' + flipped(long), '01' + long] } }, breaks: 'Keeping 64 bits of a row. All the difference is in the second bulb, and just the front falls out of the number.', catches: ['Takes opposite rows for different'] },
    { name: 'Largest size, by chance', size: LONG, make: 'random', want: bySorting, breaks: 'Comparing each row with all others, and most of them only differ far behind.', catches: ['each-as-the-goal', 'Takes opposite rows for different'] },
    { name: 'Largest size, all alike', size: LONG, make: (r, n) => { const row = bulbs(r, WIDE); return { rows: r.list(n, () => either(r, row)) } }, want: ({ rows }) => rows.length, breaks: 'Comparing each row with all others to the last bulb. All rows are equal or opposite, so nothing ends early.', catches: ['each-as-the-goal'] },
    { name: 'Largest size, only the end differs', size: LONG, make: (r, n) => { const row = bulbs(r, WIDE - 12); return { rows: r.list(n, () => either(r, row + bulbs(r, 12))) } }, want: bySorting, breaks: 'Cutting long rows short. The first 88 bulbs say nothing here, as all the difference is in the last twelve.', catches: ['each-as-the-goal', 'Reads a row as one number'] },
    { name: 'Largest size, only the front differs', size: LONG, make: (r, n) => { const row = bulbs(r, WIDE - 12), fronts = r.list(30, () => bulbs(r, 12)); return { rows: r.list(n, () => either(r, r.pick(fronts) + row)) } }, want: bySorting, breaks: 'Keeping only the end of a row. The last 88 bulbs are equal or opposite in all rows, and the first twelve decide.', catches: ['Takes opposite rows for different', 'Reads a row as one number'], near: ['each-as-the-goal'] },
    { name: 'Largest size, nothing alike', size: LONG, make: (r, n) => ({ rows: r.list(n, () => bulbs(r, WIDE)) }), want: bySorting, breaks: 'Comparing what comes first only. 20,000 rolled rows make about as many groups.', near: ['each-as-the-goal'] },
  ],
  random: (r, n = 0) => {
    if (!n) { const wide = r.int(1, 5), some = r.list(r.int(1, 3), () => bulbs(r, wide)); return { rows: r.list(r.int(1, 8), () => either(r, r.chance(0.2) ? bulbs(r, wide) : r.pick(some))) } }
    const first = bulbs(r, WIDE), some = r.list(20, () => turnAt(first, r.int(60, WIDE - 1)))
    return { rows: r.list(n, () => either(r, r.chance(0.1) ? bulbs(r, WIDE) : r.pick(some))) }
  },
  worst: (n) => ({ rows: range(0, n).map((i) => (i % 2 ? '01' : '10').repeat(10)) }),
  approaches: [{ code: { js: `
function mostPlainRows(rows) {
  const count = new Map();                         //@ begin
  let best = 0;                                    //@ begin
  for (const row of rows) {
    let form = row;                                //@ form
    if (row[0] === '1') {                          //@ form
      form = row.replace(/[01]/g, (x) => (x === '0' ? '1' : '0'));         //@ flip
    }
    count.set(form, (count.get(form) ?? 0) + 1);   //@ count
    best = Math.max(best, count.get(form));        //@ count
  }
  return best;                                     //@ end
}
` } }],
}
