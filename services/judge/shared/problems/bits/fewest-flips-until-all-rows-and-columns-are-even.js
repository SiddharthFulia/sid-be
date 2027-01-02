// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (n) => Array.from({ length: n }, (_, i) => i)
const xorOf = (numbers) => numbers.reduce((a, b) => a ^ b, 0)
const ALL = 1073741823
function sent(r, n) {
  const table = r.list(n - 1, () => { const row = r.ints(n - 1, 0, ALL); return [...row, xorOf(row)] })
  return [...table, range(n).map((j) => xorOf(table.map((row) => row[j])))]
}
const some = (n, word) => `${n || 'no'} wrong ${word}${n === 1 ? '' : 's'}`
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : `${xs[0]}`)
export default {
  level: 'medium',
  sections: ['greedy', 'matrices'],
  call: {
    name: 'fewestFlips',
    takes: { table: { type: 'int[][]', label: 'The table that arrived', min: 0, max: 1073741823, least: 1, upTo: 500, most: 4 } },
    gives: 'int',
    valid: ({ table }) => {
      if (table.some((row) => row.length !== table[0].length)) return 'All rows need the same length.'
      if (table[0].length < 1 || table[0].length > 500) return 'A row has 1 to 500 numbers.'
    },
  },
  examples: [
    { in: { table: [[0, 7, 5, 5], [5, 0, 6, 3], [7, 1, 3, 4]] }, out: 6, why: 'At the place worth 4 one row and one column are wrong, at the 2 one row and three columns, at the 1 two rows and no column. That takes 1, 3 and 2 flips.' },
    { in: { table: [[6], [6], [1]] }, out: 5, why: 'With only one column each row has to be 0. The two sixes need two flips each, the 1 needs one. That the column is wrong as well costs nothing more.' },
    { in: { table: [[3, 3], [3, 3]] }, out: 0, why: 'Every row and every column has the XOR 0 already.' },
  ],
  hidden: [
    { name: 'A single number', in: { table: [[5]] }, breaks: 'Counting the row and the column one after the other. One flip mends both, so the 5 costs 2 and not 4.', catches: ['Adds wrong rows and wrong columns'] },
    { name: 'One row', in: { table: [[3, 5, 6]] }, breaks: 'Looking only at the rows. This one has the XOR 0, but each number is a column of its own and has to become 0.', catches: ['Looks only at the rows'] },
    { name: 'One column', in: { table: [[7], [7]] }, breaks: 'Looking only at the columns. This one is fine, and both rows are wrong at three places.', catches: ['Looks only at the columns'] },
    { name: 'Nothing was hit', in: { table: [[1, 2, 3], [4, 5, 1], [5, 7, 2]] }, breaks: 'Code that always finds something to mend. All rows and columns have the XOR 0 here.' },
    { name: 'Rows at one place, columns at another', in: { table: [[3, 1, 0], [2, 0, 0]] }, breaks: 'Comparing all wrong rows with all wrong columns at once. At the place worth 2 both rows are wrong, at the 1 two columns, and no flip helps both.', catches: ['Compares the totals of all places'] },
    { name: 'One number with many ones', in: { table: [[0, 0], [0, 15]] }, breaks: 'Counting numbers that have to change. One number is wrong here, but at four places.', catches: ['Counts numbers instead of places'] },
    { name: 'The highest place', in: { table: [[536870912, 0, 0], [0, 536870912, 0], [0, 0, 536870912], [0, 0, 0]] }, breaks: 'A loop over the places that ends one too early. Only the thirtieth place is hit, in three rows and three columns.', catches: ['Leaves out the highest place'] },
    { name: 'Five by five, by chance', size: 5, make: 'random', breaks: 'Mixing up the places. Each of the 30 has its own number of wrong rows and columns.', catches: ['Adds wrong rows and wrong columns', 'Compares the totals of all places', 'Counts numbers instead of places'] },
    { name: 'Largest size, all lamps on', size: 500, make: (r, n) => ({ table: Array.from({ length: n - 1 }, () => Array(n).fill(1073741823)).concat([Array(n).fill(0)]) }), want: ({ table }) => 30 * table[0].length, breaks: 'Trying out flips. All 500 columns are wrong at all 30 places, and not one row.', catches: ['flip-by-flip', 'Looks only at the rows'] },
    { name: 'Largest size, hit along the diagonal', size: 500, make: (r, n) => { const table = sent(r, n); range(n).forEach((i) => { table[i][i] ^= ALL }); return { table } }, want: ({ table }) => 30 * table.length, breaks: 'Anything that takes the wrong rows and the wrong columns for two different jobs. Every row and every column is wrong here, at all places.', catches: ['flip-by-flip', 'Adds wrong rows and wrong columns'] },
    { name: 'Largest size, each place hit differently', size: 500, make: (r, n) => {
      const table = sent(r, n), most = n % 2 ? n : n - 1
      for (const place of range(30)) {
        const rows = r.shuffle(range(n)).slice(0, Math.min(most, 10 * place + 1)), columns = r.shuffle(range(n)).slice(0, Math.min(most, 291 - 10 * place)), spare = r.int(0, n - 1)
        range(Math.max(rows.length, columns.length)).forEach((k) => { table[rows[k] ?? spare][columns[k] ?? spare] ^= 2 ** place })
      }
      return { table }
    }, want: () => range(30).reduce((sum, place) => sum + Math.max(10 * place + 1, 291 - 10 * place), 0), breaks: 'Taking the larger count only once, for the whole table. At the low places up to 291 columns are wrong, at the high ones up to 291 rows.', catches: ['flip-by-flip', 'Compares the totals of all places', 'Adds wrong rows and wrong columns'] },
  ],
  random: (r, n) => {
    const height = n || r.int(1, 4), width = n || r.int(1, 4), most = n ? 1073741823 : r.pick([3, 7, 15])
    return { table: r.list(height, () => r.ints(width, 0, most)) }
  },
  approaches: [{ code: { js: `
function fewestFlips(table) {
  const rows = new Array(table.length).fill(0);
  const columns = new Array(table[0].length).fill(0);
  for (let i = 0; i < rows.length; i++) {
    for (let j = 0; j < columns.length; j++) {
      rows[i] ^= table[i][j];                            //@ collect
      columns[j] ^= table[i][j];                         //@ collect
    }
  }
  let flips = 0;
  for (let place = 29; place >= 0; place--) {
    let r = 0, c = 0;
    for (const x of rows) r += (x >> place) & 1;         //@ count
    for (const x of columns) c += (x >> place) & 1;      //@ count
    flips += Math.max(r, c);                             //@ add
  }
  return flips;                                          //@ end
}
` } }],
}
