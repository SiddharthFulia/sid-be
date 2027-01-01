// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
export default {
  level: 'easy',
  sections: ['advanced-graphs'],
  call: {
    name: 'findCaptain',
    takes: { knows: { type: 'string[]', label: 'Who knows whom, row by row', least: 1, upTo: 500, most: 7 } },
    gives: 'int',
    valid({ knows }) {
      const n = knows.length
      if (knows.some((line) => !/^[01]*$/.test(line))) return 'The rows of the table have only 0 and 1, such as 0110.'
      if (knows.some((line) => line.length !== n)) return `With ${n} rows, each row needs ${n} signs: one for each person.`
      if (knows.some((line, a) => line[a] === '1')) return 'Nobody is asked about themselves: row 0 begins with a 0, row 1 has a 0 at place 1, and so on.'
    },
  },
  examples: [
    { in: { knows: ['001010', '101010', '100010', '011010', '000000', '001010'] }, out: 4, why: 'Row 4 has no 1, so 4 knows nobody. And all the others have a 1 at place 4.' },
    { in: { knows: ['0100', '0000', '0100', '0010'] }, out: -1, why: 'Person 1 knows nobody. But 3 does not know person 1, so he is a stranger and not the captain.' },
    { in: { knows: ['010', '001', '010'] }, out: -1, why: 'Person 1 is known to both others, but knows person 2. So he has been here before today.' },
  ],
  cases: [
    { name: 'One person', in: { knows: ['0'] } },
    { name: 'Two persons, the second is the captain', in: { knows: ['01', '00'] } },
    { name: 'Two strangers', in: { knows: ['00', '00'] } },
    { name: 'Two old friends', in: { knows: ['01', '10'] } },
    { name: 'The captain is the last one', in: { knows: ['01001', '00101', '00011', '10001', '00000'] } },
    { name: 'The captain is the first one', in: { knows: ['00000', '10100', '11010', '10001', '10000'] } },
    { name: 'All know each other', in: { knows: ['0111', '1011', '1101', '1110'] } },
    { name: 'A single one does not know him', in: { knows: ['00010', '00010', '00010', '00000', '10000'] } },
    { name: 'He knows a single one', in: { knows: ['00100', '10100', '01000', '00100', '00100'] } },
    { name: 'He knows somebody asked long before', in: { knows: ['01111', '00110', '00010', '10000', '00010'] } },
  ],
  large: [500],
  random(r, n) {
    const size = n || r.int(1, 6), often = r.pick([0.2, 0.5, 0.8])
    const table = r.list(size, (a) => r.list(size, (b) => (a !== b && r.chance(often) ? 1 : 0)))
    if (n || r.chance(0.75)) { const c = r.int(0, size - 1); for (let i = 0; i < size; i++) { table[c][i] = 0; if (i !== c) table[i][c] = 1 } }
    if (!n && size > 1 && r.chance(0.3)) { const a = r.int(0, size - 1), b = r.int(0, size - 2), k = b >= a ? b + 1 : b; table[a][k] = 1 - table[a][k] }
    return { knows: table.map((line) => line.join('')) }
  },
  worst: (n) => ({ knows: upTo(n).map((a) => '0'.repeat(a + 1) + '1'.repeat(n - a - 1)) }),
  approaches: [{ code: { js: `
function findCaptain(knows) {
  const n = knows.length;
  let maybe = 0;                               //@ begin
  for (let other = 1; other < n; other++) {
    if (knows[maybe][other] === "1") {         //@ ask
      maybe = other;                           //@ swap
    }
  }

  for (let other = 0; other < n; other++) {
    if (other === maybe) continue;
    if (knows[maybe][other] === "1" || knows[other][maybe] === "0") {   //@ check
      return -1;                               //@ none
    }
  }
  return maybe;                                //@ found
}
` } }],
}
