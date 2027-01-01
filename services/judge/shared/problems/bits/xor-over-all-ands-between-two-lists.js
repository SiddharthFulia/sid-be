// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'leftOver',
    takes: {
      ours: { type: 'int[]', label: 'Our pupils', min: 0, max: 1000000000, least: 1, upTo: 50000, most: 4 },
      theirs: { type: 'int[]', label: 'Their pupils', min: 0, max: 1000000000, least: 1, upTo: 50000, most: 4 },
    },
    gives: 'int',
  },
  examples: [
    { in: { ours: [2, 7, 11], theirs: [6, 14, 15] }, out: 6, why: 'There are 2 ribbons for sport 8, 3 for sport 4, 9 for sport 2 and 2 for sport 1. One is left over for 4 and one for 2, because 3 and 9 are odd.' },
    { in: { ours: [5, 5], theirs: [7] }, out: 0, why: 'Two pupils with the same number hang up the same ribbons. So every ribbon finds a partner.' },
    { in: { ours: [1, 2], theirs: [3, 4] }, out: 3, why: '1 & 3 is 1, 2 & 3 is 2, and with the 4 nobody has a sport in common. The ribbons 1 and 2 are different, so both are left over.' },
    { in: { ours: [12], theirs: [10] }, out: 8, why: 'One meeting only. 12 is 8 + 4 and 10 is 8 + 2, so both like sport 8.' },
  ],
  cases: [
    { name: 'Nobody likes any sport', in: { ours: [0], theirs: [0, 0] } },
    { name: 'No sport in common', in: { ours: [8, 4], theirs: [2, 1] } },
    { name: 'Two equal pupils on both sides', in: { ours: [3, 3], theirs: [3, 3] } },
    { name: 'Three equal pupils on both sides', in: { ours: [5, 5, 5], theirs: [5, 5, 5] } },
    { name: 'One of ours, four of theirs', in: { ours: [9], theirs: [1, 8, 9, 12] } },
    { name: 'The largest numbers', in: { ours: [1000000000, 536870912, 999999999], theirs: [999999999] } },
    { name: 'Eleven against seven', in: { ours: Array(11).fill(6), theirs: [6, 6, 6, 6, 6, 3, 3] } },
    { name: 'Different pupils, nothing left over', in: { ours: [1, 2, 3], theirs: [5, 6, 7] } },
    { name: 'Only the largest number', in: { ours: [1000000000], theirs: [1000000000] } },
  ],
  large: [300, 5000, 50000],
  random: (r, n) => ({ ours: r.ints(n ?? r.int(1, 4), 0, n ? 1000000000 : 15), theirs: r.ints(n ?? r.int(1, 4), 0, n ? 1000000000 : 15) }),
  worst: (n) => ({ ours: range(0, n).map((i) => 1000000000 - i), theirs: range(0, n).map((i) => 536870912 + 3 * i) }),
  approaches: [{ code: { js: `
function leftOver(ours, theirs) {
  let ourOne = 0, theirOne = 0;    //@ begin
  for (const x of ours) {
    ourOne ^= x;                   //@ ours
  }
  for (const y of theirs) {
    theirOne ^= y;                 //@ theirs
  }
  return ourOne & theirOne;        //@ done
}
` } }],
}
