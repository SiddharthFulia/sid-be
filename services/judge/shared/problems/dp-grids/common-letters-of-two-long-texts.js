// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'very hard',
  sections: ['bits', 'strings'],
  call: {
    name: 'longestEqualChain',
    takes: {
      first: { type: 'string', label: 'First string of beads', least: 0, upTo: 50000, most: 8, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      second: { type: 'string', label: 'Second string of beads', least: 0, upTo: 50000, most: 8, letters: 'a-z', lettersSay: 'only small letters from a to z' },
    },
    gives: 'int',
  },
  examples: [
    { in: { first: 'coconuts', second: 'scions' }, out: 4, why: 'c, o, n and s can stay. The first s of the second string has to go, and so has the i.' },
    { in: { first: 'stable', second: 'tables' }, out: 5, why: 'Only the s is in the wrong place. Take it off both strings.' },
    { in: { first: 'green', second: 'sky' }, out: 0, why: 'No colour is on both strings, so nothing can stay.' },
  ],
  hidden: [
    { name: 'Two bare strings', in: { first: '', second: '' }, breaks: 'Reading a first bead that is not there. Nothing is left on both, and that is 0.' },
    { name: 'The other way round', in: { first: 'abcd', second: 'dcba' }, breaks: 'Counting common colours. All four are on both strings, but no two of them in the same order.', catches: ['Counts common beads without their order'] },
    { name: 'Other beads in between', in: { first: 'axbxcx', second: 'yaybyc' }, breaks: 'Looking for an equal piece in one stretch. The three common beads are not neighbours on either string.', catches: ['Wants them side by side'] },
    { name: 'The last one is first', in: { first: 'bcdea', second: 'abcde' }, breaks: 'Taking each bead as soon as it fits. The a fits at the very end, and then there is no room for the other four.', catches: ['Takes each bead as soon as it fits'] },
    { name: 'Doubles', in: { first: 'aabba', second: 'abab' }, breaks: 'Using a bead twice. The second string has two of a colour in a different order than the first one.', catches: ['Adds and forgets the other lamps'] },
    { name: 'From the 65th to the first', size: 65, make: () => ({ first: `b${'a'.repeat(63)}c`, second: 'cb' }), want: () => 1, breaks: 'Losing the carry. It has to run from the first bead to the 65th, over the border between two numbers of 64 bits.', catches: ['Loses the carry between two numbers'] },
    { name: 'Largest size, hardly an equal pair', size: 50000, make: (r, n) => ({ first: r.list(n, (i) => (i % 500 ? r.pick([...'abcdefg']) : 'z')).join(''), second: r.list(n, (i) => (i % 250 ? r.pick([...'hijklmn']) : 'z')).join('') }), want: () => 100, breaks: 'Filling the whole table. Only one colour is on both strings, and nearly all of the 2,500 million cells just copy a neighbour.', catches: ['row-by-row'] },
    { name: 'Largest size, one colour', size: 50000, make: 'worst', want: ({ first }) => first.length, breaks: 'Going through all equal pairs. With a single colour there are 2,500 million of them.', catches: ['row-by-row', 'equal-pairs'] },
    { name: 'Largest size, two halves', size: 50000, make: (r, n) => ({ first: 'a'.repeat(n / 2) + 'b'.repeat(n / 2), second: 'b'.repeat(n / 2) + 'a'.repeat(n / 2) }), want: () => 25000, breaks: 'Counting colours. Both strings have 25,000 beads of each colour, but only one of the two halves can stay.', catches: ['row-by-row', 'equal-pairs', 'Counts common beads without their order'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Any loss of a carry. There are thousands of blocks, and many of them reach over the border between two numbers.', catches: ['row-by-row', 'equal-pairs', 'Loses the carry between two numbers', 'Takes each bead as soon as it fits'] },
  ],
  random: (r, n) => (n ? { first: r.word(n, 'abcdefghijklmnopqrstuvwxyz'), second: r.word(n, 'abcdefghijklmnopqrstuvwxyz') } : { first: r.word(r.int(0, 8), 'abc'), second: r.word(r.int(0, 7), 'abc') }),
  worst: (n) => ({ first: 'a'.repeat(n), second: 'a'.repeat(n) }),
  approaches: [{ code: { js: `
function longestEqualChain(first, second) {
  const WIDTH = 30, FULL = 2 ** WIDTH - 1;
  const size = Math.floor(first.length / WIDTH) + 1;
  const marks = Array.from({ length: 26 }, () => new Int32Array(size));
  for (let j = 0; j < first.length; j++) {
    marks[first.charCodeAt(j) - 97][Math.floor(j / WIDTH)] |= 1 << (j % WIDTH);
  }
  const lamps = new Int32Array(size).fill(FULL);           //@ begin
  for (let i = 0; i < second.length; i++) {
    const match = marks[second.charCodeAt(i) - 97];
    let carry = 0;
    for (let w = 0; w < size; w++) {
      const hit = lamps[w] & match[w];                     //@ marks
      const sum = lamps[w] + hit + carry;
      carry = sum >>> WIDTH;
      lamps[w] = (sum & FULL) | (lamps[w] - hit);          //@ add
    }
  }
  let dark = 0;
  for (const part of lamps) {
    for (let rest = FULL - part; rest > 0; rest &= rest - 1) dark++;
  }
  return dark;                                             //@ end
}
` } }],
}
