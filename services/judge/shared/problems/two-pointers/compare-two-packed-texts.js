// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const stripesOf = (note) => [...note.matchAll(/([a-z])(\d+)/g)].map(([, colour, length]) => [colour, Number(length)])
const packed = (stripes) => stripes.map(([colour, length]) => colour + length).join('')
export default {
  level: 'medium',
  sections: ['strings'],
  call: {
    name: 'equalPlaces',
    takes: {
      first: { type: 'string', label: 'Note of the first ribbon', letters: 'a-z0-9', lettersSay: 'only small letters and digits', least: 2, upTo: 550000, most: 12 },
      second: { type: 'string', label: 'Note of the second ribbon', letters: 'a-z0-9', lettersSay: 'only small letters and digits', least: 2, upTo: 550000, most: 12 },
    },
    gives: 'long',
    valid: ({ first, second }) => {
      for (const note of [first, second]) {
        if (note.replace(/[a-z][1-9]\d{0,9}/g, '') !== '') return 'A note is made of letters, each followed by a length from 1 on without zeros in front.'
        const stripes = stripesOf(note)
        if (stripes.length > 50000) return 'A note has at most 50,000 stripes.'
        if (stripes.some(([, length]) => length > 1e9)) return 'A stripe is at most 1,000,000,000 centimetres long.'
      }
      return undefined
    },
  },
  examples: [
    { in: { first: 'r2g5b2', second: 'r4b1g5' }, out: 4, why: 'Both are r from 0 to 2 cm and g from 5 to 7 cm. From 9 to 10 cm the second ribbon lies alone.' },
    { in: { first: 'w10', second: 'w7w2' }, out: 9, why: 'The second ribbon is 9 cm long and w all the way, in two stripes of the same colour. The first one is 1 cm longer.' },
    { in: { first: 'o3k3', second: 'k3o3' }, out: 0, why: 'Both have the same stripes, but at every place an o lies beside a k.' },
  ],
  hidden: [
    { name: 'One short stripe each', in: { first: 'k1', second: 'k1' }, breaks: 'Code that looks at a stripe only when the next one begins. Here there is no next one, and the only centimetre counts.' },
    { name: 'One stripe against three', in: { first: 'a6', second: 'a1a2a3' }, breaks: 'Going on to the next stripe in both ribbons. The long stripe has to stay until all three short ones are used up.', catches: ['Moves on in both ribbons each time', 'Counts pieces, not centimetres'] },
    { name: 'The long stripe twice', in: { first: 'd5c1', second: 'd3d4' }, breaks: 'Forgetting that 3 of the 5 centimetres are used up. Then the second piece gets 4 centimetres of d and not 2.', catches: ['Forgets that a part is used up'] },
    { name: 'Lengths with several digits', in: { first: 'd12e30', second: 'd11e31' }, breaks: 'Reading one digit after the letter. Then 12 and 11 both become 1, and 30 becomes 3.', catches: ['Reads only one digit'] },
    { name: 'The same stripes in another order', in: { first: 'a2b3c2', second: 'c3a2b2' }, breaks: 'Adding up how much there is of each colour. Both ribbons have all three, but only 2 centimetres of b lie side by side.', catches: ['Compares how much there is of each colour'] },
    { name: 'The second ribbon ends first', in: { first: 'n4s4n9', second: 'n5' }, breaks: 'Running past the end of the shorter ribbon, or counting n again that has no neighbour any more.', catches: ['Compares how much there is of each colour'] },
    { name: 'A colour that comes back', in: { first: 'x1y1x1y1x1', second: 'x1z1x2y1' }, breaks: 'Keeping one entry for each colour. Here x and y come more than once, and each stripe needs its own place.' },
    { name: 'Ten stripes of a billion', size: 10, make: (r, n) => ({ first: packed(Array(n).fill(['q', 1e9])), second: packed(Array(n).fill(['q', 1e9])) }), want: ({ first }) => stripesOf(first).length * 1e9, breaks: 'Walking centimetre by centimetre. The notes are short, but 10 billion steps are not done in time.', catches: ['centimetre-by-centimetre', 'Counts in 32 bits'] },
    { name: 'Largest size, every length at its limit', size: 50000, make: (r, n) => ({ first: packed(Array(n).fill(['u', 1e9])), second: packed(range(0, n).map((i) => [i % 2 ? 'v' : 'u', 1e9])) }), want: ({ first }) => Math.ceil(stripesOf(first).length / 2) * 1e9, breaks: 'A sum in 32 bits. 25,000 stripes of a billion centimetres agree, and that makes 25,000,000,000,000.', catches: ['centimetre-by-centimetre', 'Counts in 32 bits'] },
    { name: 'Largest size, one stripe against many', size: 50000, make: (r, n) => ({ first: packed([['m', 1e9]]), second: packed(range(0, n).map((i) => ['mno'[i % 3], 2])) }), want: ({ second }) => Math.ceil(stripesOf(second).length / 3) * 2, breaks: 'Leaving the long stripe after the first short one. It lies beside all 50,000 stripes of the other ribbon.' },
    { name: 'Largest size, cuts that never meet', size: 50000, make: (r, n) => ({ first: packed(range(0, n).map((i) => ['gh'[i % 2], 2])), second: packed([['g', 1], ...range(1, n).map((i) => ['hg'[i % 2], 2])]) }), breaks: 'Waiting for a place where both ribbons change their colour. Here one of them always changes in the middle of a stripe of the other.' },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Comparing each stripe with each. That would be 2.5 billion comparisons, and most of these stripes never lie side by side.', catches: ['centimetre-by-centimetre', 'Counts in 32 bits'] },
  ],
  random: (r, n) => {
    const some = (k, most, letters) => packed(r.list(k, () => [r.pick(letters), r.int(1, most)]))
    return n === undefined ? { first: some(r.int(1, 4), 4, ['a', 'b', 'c']), second: some(r.int(1, 4), 4, ['a', 'b', 'c']) } : { first: some(n, 1e9, [...'abcd']), second: some(n, 1e9, [...'abcd']) }
  },
  worst: (n) => ({ first: packed(range(0, n).map((i) => ['gh'[i % 2], 2])), second: packed([['g', 1], ...range(1, n).map((i) => ['hg'[i % 2], 2])]) }),
  approaches: [{ code: { js: `
function equalPlaces(first, second) {
  const a = stripes(first), b = stripes(second);          //@ read
  let i = 0, j = 0, same = 0;                             //@ read
  while (i < a.length && j < b.length) {
    const piece = Math.min(a[i][1], b[j][1]);             //@ piece
    if (a[i][0] === b[j][0]) same += piece;               //@ piece add
    a[i][1] -= piece;                                     //@ take
    b[j][1] -= piece;                                     //@ take
    if (a[i][1] === 0) i++;                               //@ take upper
    if (b[j][1] === 0) j++;                               //@ take lower
  }
  return same;                                            //@ end
}

function stripes(note) {
  return [...note.matchAll(/([a-z])(\\d+)/g)].map(([, c, n]) => [c, Number(n)]);
}
` } }],
}
