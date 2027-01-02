// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const sumOf = (xs) => xs.reduce((a, b) => a + b, 0)
export default {
  level: 'easy',
  sections: ['arrays'],
  call: {
    name: 'mostCoins',
    takes: {
      upper: { type: 'int[]', label: 'Upper platform', min: -10000, max: 10000, least: 1, upTo: 100000, most: 7 },
      lower: { type: 'int[]', label: 'Lower platform', min: -10000, max: 10000, least: 1, upTo: 100000, most: 7 },
    },
    gives: 'int',
    valid: ({ upper, lower }) => (upper.length !== lower.length ? 'Both platforms need the same number of fields.' : undefined),
  },
  examples: [
    { in: { upper: [3, -2, 7, -1], lower: [-4, 2, 1, 6] }, out: 15, why: 'Drop on the third field: 3 − 2 + 7 above and 1 + 6 below make 15.' },
    { in: { upper: [-4], lower: [-3] }, out: -7, why: 'There is only one field. You drop there and lose 4 and 3 coins.' },
    { in: { upper: [-5, -1, -6], lower: [-2, -3, -4] }, out: -13, why: 'Drop on the second field: −5 − 1 above and −3 − 4 below. Every other way loses more.' },
  ],
  hidden: [
    { name: 'One field, one plus and one minus', in: { upper: [5], lower: [-2] }, breaks: 'Leaving out one of the two numbers. You stand on both fields, so both count.', catches: ['Counts only one number at the drop'] },
    { name: 'Everything costs coins', in: { upper: [-3, -8], lower: [-6, -1] }, breaks: 'Beginning with 0 as the best result so far. You have to finish, and every way loses coins.', catches: ['Begins with 0 as the best'] },
    { name: 'Drop on the first field', in: { upper: [2, -9, -9], lower: [1, 4, 3] }, breaks: 'Trying the drop only from the second field on.' },
    { name: 'Drop on the last field', in: { upper: [6, 5, 8], lower: [-7, -4, 1] }, breaks: 'Ending the loop one field too early. The last field is a place to drop like any other.', catches: ['Never drops on the last field'] },
    { name: 'A field without coins', in: { upper: [4, -1], lower: [0, 3] }, breaks: 'Skipping a field with 0 coins. Nothing is gained there, but it is the best place to drop.' },
    { name: 'No way back up', in: { upper: [1, 9, 1, 9], lower: [9, 1, 9, 1] }, breaks: 'Taking the larger number on each field. That would mean to change three times, also from below to above.', catches: ['Takes the better one on every field'] },
    { name: 'It pays to wait', in: { upper: [1, 2, 50], lower: [3, 1, 1] }, breaks: 'Dropping as soon as the lower number is larger. The 50 coins above come later.', catches: ['Drops as soon as it looks better below'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Adding up the whole way anew for each field.', catches: ['add-up-anew: js, python, cpp'], near: ['add-up-anew: java'] },
    { name: 'Largest size, all 10,000', size: 100000, make: (r, n) => ({ upper: Array(n).fill(10000), lower: Array(n).fill(10000) }), want: ({ upper }) => 10000 * (upper.length + 1), breaks: 'A way has one number more than there are fields. Whoever counts the drop only once is 10,000 coins short.', catches: ['add-up-anew: js, python, cpp', 'Counts only one number at the drop'], near: ['add-up-anew: java'] },
    { name: 'Largest size, all -10,000', size: 100000, make: (r, n) => ({ upper: Array(n).fill(-10000), lower: Array(n).fill(-10000) }), want: ({ upper }) => -10000 * (upper.length + 1), breaks: 'A start value that is too large, for example 0 or -1,000,000.', catches: ['add-up-anew: js, python, cpp', 'Begins with 0 as the best'], near: ['add-up-anew: java'] },
    { name: 'Largest size, drop on the last field', size: 100000, make: (r, n) => ({ upper: r.ints(n, 1, 10000), lower: r.ints(n, -10000, -1) }), want: ({ upper, lower }) => sumOf(upper) + lower.at(-1), breaks: 'Ending the loop one field too early.', catches: ['add-up-anew: js, python, cpp', 'Never drops on the last field'], near: ['add-up-anew: java'] },
  ],
  random: (r, n) => { const size = n ?? r.int(1, 6), most = n ? 10000 : 9; return { upper: r.ints(size, -most, most), lower: r.ints(size, -most, most) } },
  worst: (n) => ({ upper: upTo(n).map((i) => (i % 7) - 3), lower: upTo(n).map((i) => (i % 5) - 2) }),
  approaches: [{ code: { js: `
function mostCoins(upper, lower) {
  let above = 0, below = -Infinity;
  for (let i = 0; i < upper.length; i++) {
    above += upper[i];                                     //@ up
    below = Math.max(below, above) + lower[i];             //@ down
  }
  return below;                                            //@ end
}
` } }],
}
