// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOST = 9000000000000000
export default {
  level: 'medium',
  sections: ['bits'],
  call: {
    name: 'addWeight',
    takes: {
      row: { type: 'string', label: 'Weights on the scales', least: 1, upTo: 200000, most: 6, letters: '01', lettersSay: 'only the digits 0 and 1' },
      extra: { type: 'long', label: 'Grams to add', min: -MOST, max: MOST, most: 20 },
    },
    gives: 'string',
    valid: ({ row }) => (/^0./.test(row) ? 'Write the row without a 0 in front. Empty scales are "0".' : undefined),
  },
  examples: [
    { in: { row: '11010', extra: 7 }, out: '11101', why: '16 - 8 - 2 = 6 grams are shown now. For 13 grams 16, 4 and 1 stand on the left and 8 on the right.' },
    { in: { row: '10', extra: -9 }, out: '110101', why: 'From -2 to -11: 16 + 4 + 1 on the left and 32 on the right.' },
    { in: { row: '1110', extra: 6 }, out: '0', why: '4 - 8 - 2 is -6. With 6 more the pointer shows 0, and the scales are empty.' },
  ],
  hidden: [
    { name: 'Nothing on nothing', in: { row: '0', extra: 0 }, breaks: 'Giving back an empty text. Empty scales are written as a single 0.' },
    { name: 'One gram to the right', in: { row: '0', extra: -1 }, breaks: 'Looking at one place only. -1 needs two weights, 1 on the left and 2 on the right.', catches: ['Stops at the end of the row', 'Takes the remainder with its sign'] },
    { name: 'A carry that runs away', in: { row: '11', extra: 1 }, breaks: 'Replacing two equal weights by the next two. Here this makes new pairs again and again, though the scales get empty.', catches: ['Keeps zeros in front'] },
    { name: 'A carry through the whole row', in: { row: '1010101010101', extra: 1 }, breaks: 'A carry that does not change its sign, or one that is lost at the end. All 13 places change, and two new ones come.', catches: ['Stops at the end of the row', 'Carries as in base two'] },
    { name: 'The heaviest weight goes', in: { row: '100100', extra: 32 }, breaks: 'Leaving zeros in front or reading the row from the wrong side. The 32 goes, and only the 4 stays.', catches: ['Reads the heaviest first', 'Keeps zeros in front'] },
    { name: 'Nothing to add', in: { row: '10011', extra: 0 }, breaks: 'Turning the row around. Nothing is added, so the same row comes back.', catches: ['Reads the heaviest first'] },
    { name: 'Sixty places', in: { row: '101100111000111100001111100000111111000000111111100000001101', extra: -77 }, breaks: 'Reading the row as a usual number. Its value has 18 digits, and JavaScript keeps only about 16 of them.', catches: ['Reads the row as a usual number'] },
    { name: 'Largest amount, empty scales', size: 54, make: (r, n) => ({ row: '0', extra: n < 54 ? 2 ** (n - 1) : MOST }), breaks: 'Shifting a number in 32 bits, or putting it on gram by gram. 55 places are needed.', catches: ['Carries as in base two', 'gram-by-gram'] },
    { name: 'Smallest amount, empty scales', size: 54, make: (r, n) => ({ row: '0', extra: n < 54 ? 1 - 2 ** (n - 1) : -MOST }), breaks: 'Rounding half of a negative number towards 0. Then a gram gets lost at every odd place.', catches: ['Takes the remainder with its sign', 'gram-by-gram'] },
    { name: 'Longest row, by chance', size: 200000, make: 'random', breaks: 'Every way that needs the value of the row or as many steps as there are grams.', catches: ['gram-by-gram', 'Reads the row as a usual number'] },
    { name: 'Longest row, one long carry', size: 200000, make: 'worst', breaks: 'Following a carry with a recursion. It goes through 199,999 places and two new ones.', catches: ['Stops at the end of the row', 'Reads the row as a usual number'] },
    { name: 'Longest row, full of weights', size: 200000, make: (r, n) => ({ row: '1'.repeat(n), extra: -MOST }), breaks: 'Believing that a full row must get longer. And nobody takes away nine quadrillion grams one by one.', catches: ['gram-by-gram', 'Reads the row as a usual number', 'Takes the remainder with its sign'] },
  ],
  random: (r, size) => {
    if (size) return { row: `1${r.word(size - 1, '01')}`, extra: r.pick([1, -1]) * r.int(Math.floor(MOST / 2), MOST) }
    const row = r.word(r.int(1, 6), r.pick(['01', '01', '011'])).replace(/^0+(?=.)/, '')
    return { row, extra: r.chance(0.3) ? r.int(-3, 3) : r.int(-20, 20) }
  },
  worst: (n) => ({ row: `10${'10'.repeat(Math.max(0, (n - 3) >> 1))}1`, extra: 1 }),
  approaches: [{ code: { js: `
function addWeight(row, extra) {
  const n = row.length, out = [];
  let carry = extra;                     //@ begin
  for (let i = 0; i < n || carry !== 0; i++) {
    const digit = i < n ? Number(row[n - 1 - i]) : 0;
    const right = i % 2;                 // 1 on the right side
    const flipped = digit ^ right;       //@ flip
    const total = flipped + carry;       //@ sum
    const bit = total % 2 === 0 ? 0 : 1; //@ sum
    carry = (total - bit) / 2;           //@ sum
    out.push(bit ^ right);               //@ back
  }
  return out.reverse().join('').replace(/^0+/, '') || '0';   //@ end
}
` } }],
}
