// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['advanced-strings'],
  call: {
    name: 'smallestPeriods',
    takes: { row: { type: 'string', label: 'Row of tiles', least: 1, upTo: 40000, most: 10, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'int[]',
  },
  examples: [
    { in: { row: 'rrbrrbrrrb' }, out: [1, 1, 3, 3, 3, 3, 3, 3, 7, 7], why: 'Up to the 8th tile “rrb” is enough, the last time cut off. The 9th tile is red and not blue. From there on it takes “rrbrrbr”, with 7 tiles.' },
    { in: { row: 'rbrbgb' }, out: [1, 2, 2, 2, 5, 6], why: '“rb” holds for four tiles. After the green one the pattern has 5 tiles, and with the last tile nothing repeats any more.' },
    { in: { row: 'gggg' }, out: [1, 1, 1, 1], why: 'One green tile, laid again and again.' },
  ],
  cases: [
    { name: 'One tile', in: { row: 'r' } },
    { name: 'Two different tiles', in: { row: 'rb' } },
    { name: 'A pattern three times', in: { row: 'rbgrbgrbg' } },
    { name: 'The last copy is cut off', in: { row: 'gbbgbbgb' } },
    { name: 'One tile breaks the pattern at the end', in: { row: 'rrrrb' } },
    { name: 'The pattern breaks twice', in: { row: 'rbrrbrbr' } },
    { name: 'The copy moves on three times', in: { row: 'rrbrrrbrrb' } },
    { name: 'A length fits only the last tile', in: { row: 'rbrbb' } },
    { name: 'The copy has to go behind the end', in: { row: 'rbrbrg' } },
  ],
  large: [1000, 40000],
  random(r, n = r.int(1, 10)) {
    if (n < 5 || r.chance(0.4)) return { row: r.word(n, r.pick(['rb', 'rrb', 'rrrbg'])) }
    const piece = r.word(r.int(1, n > 20 ? 40 : 4), 'rrb'), row = [...piece.repeat(Math.ceil(n / piece.length)).slice(0, n)]
    row[r.int(n >> 1, n - 1)] = r.pick(['r', 'b', 'g'])
    return { row: row.join('') }
  },
  worst: (n) => ({ row: n < 3 ? 'r'.repeat(n) : `${'r'.repeat(n >> 1)}b${'r'.repeat(n - (n >> 1) - 1)}` }),
  approaches: [{ code: { js: `
function smallestPeriods(row) {
  const period = [1];                                //@ begin
  let p = 1;                                         //@ begin
  for (let i = 1; i < row.length; i++) {
    while (p <= i && row[i] !== row[i - p]) {        //@ compare
      const k = i - p;                               //@ slide
      p += k > 0 ? period[k - 1] : 1;                //@ slide
    }
    period.push(p);                                  //@ add
  }
  return period;                                     //@ end
}
` } }],
}
