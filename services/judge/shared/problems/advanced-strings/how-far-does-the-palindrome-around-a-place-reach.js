// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const mirrored = (piece) => [...piece].reverse().join('')
export default {
  level: 'easy',
  sections: ['strings', 'two-pointers'],
  call: {
    name: 'mirrorStretch',
    takes: {
      street: { type: 'string', label: 'Colours of the houses', least: 1, upTo: 200000, most: 10, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      house: { type: 'int', label: 'House at the start', min: 0, max: 199999, most: 9 },
      between: { type: 'bool', label: 'Start at the gap behind it' },
    },
    gives: 'int',
    valid({ street, house, between }) {
      if (house >= street.length) return 'There is no house with this number.'
      return between && house + 1 === street.length ? 'Behind the last house there is no gap.' : undefined
    },
  },
  examples: [
    { in: { street: 'brggrby', house: 2, between: true }, out: 6, why: 'On both sides of the gap comes g, then r, then b. On the left the street is over now, so 6 houses lie in the stretch “brggrb”.' },
    { in: { street: 'wywyr', house: 2, between: false }, out: 3, why: 'Both friends see house 2, then a y on each side. Then w stands against r. The stretch is “ywy”.' },
    { in: { street: 'rgb', house: 0, between: true }, out: 0, why: 'At the gap r stands against g.' },
  ],
  hidden: [
    { name: 'One house', in: { street: 'k', house: 0, between: false }, breaks: 'Going on behind the end of the street. One house is a stretch of its own.', catches: ['Counts the house in the middle twice', 'Returns the steps and not the houses'] },
    { name: 'The whole street', in: { street: 'pqrsrqp', house: 3, between: false }, breaks: 'Stopping before the first and the last house. Both friends reach the end at the same time, and all 7 houses fit.', catches: ['Leaves out the first and the last house'] },
    { name: 'A gap in the middle of the street', in: { street: 'mnnmm', house: 1, between: true }, breaks: 'Starting at a house although there is a gap, or at the gap on the other side.', catches: ['Takes the gap for a house', 'Takes the gap before the house'] },
    { name: 'The last gap', in: { street: 'gwgrr', house: 3, between: true }, breaks: 'Looking at a house behind the last one. The two r fit, and then the street is over on the right.', catches: ['Takes the gap for a house', 'Returns the steps and not the houses'] },
    { name: 'At the front', in: { street: 'aabaa', house: 0, between: false }, breaks: 'Looking at a house before the first one. On the left there is none, so only house 0 counts.', catches: ['Counts the house in the middle twice', 'Returns the steps and not the houses'] },
    { name: 'Equal colours behind a difference', in: { street: 'xyabcayx', house: 3, between: true }, breaks: 'Going on although two houses differ. Behind b and c more pairs are equal, but the friends have stopped.' },
    { name: '300 houses, two colours', size: 300, make: (r, n) => { const half = r.word(Math.max(1, (n >> 1) - 2), 'ab'); return { street: `a${half}${mirrored(half)}b`, house: half.length, between: true } }, breaks: 'Every slip at the gap. All houses but the first and the last lie in the stretch.', catches: ['Takes the gap for a house', 'Takes the gap before the house', 'Returns the steps and not the houses'] },
    { name: 'Largest size, one colour', size: 200000, make: (r, n) => ({ street: 'e'.repeat(n), house: Math.max(0, (n >> 1) - 1), between: n > 1 }), want: ({ street }) => (street.length > 1 ? 2 * (street.length >> 1) : 1), breaks: 'Checking each longer stretch from its beginning. Here 100,000 stretches fit, up to the whole street.', catches: ['every-stretch-anew', 'Leaves out the first and the last house', 'Takes the gap for a house'] },
    { name: 'Largest size, the same from both ends', size: 200000, make: (r, n) => { const half = r.word(Math.max(1, (n - 1) >> 1), 'abcdefgh'); return { street: `${half}z${mirrored(half)}`, house: half.length, between: false } }, want: ({ street }) => street.length, breaks: 'Counting the house in the middle twice. The stretch has an odd number of houses, 199,999.', catches: ['every-stretch-anew', 'Counts the house in the middle twice', 'Leaves out the first and the last house'] },
    { name: 'Largest size, start at the last house', size: 200000, make: (r, n) => ({ street: 'e'.repeat(n), house: n - 1, between: false }), breaks: 'Going over the end. All houses are equal, and still the stretch has only one house.', catches: ['Counts the house in the middle twice', 'Returns the steps and not the houses'] },
    { name: 'Largest size, colours by chance', size: 200000, make: (r, n) => ({ street: r.word(n, 'ab'), house: r.int(0, Math.max(0, n - 2)), between: n > 1 && r.chance(0.5) }), breaks: 'Not stopping at the first difference. By chance the friends do not get far.' },
  ],
  random: (r, n = r.int(1, 10)) => {
    const half = r.word(n >> 1, 'ab'), street = r.chance(0.6) ? `${half}${n % 2 ? r.pick(['a', 'b', 'c']) : ''}${mirrored(half)}` : r.word(n, 'ab')
    const house = r.chance(0.6) ? Math.max(0, n % 2 ? n >> 1 : (n >> 1) - 1) : r.int(0, n - 1)
    return { street, house, between: house + 1 < n && (n % 2 ? r.chance(0.3) : r.chance(0.8)) }
  },
  worst: (n) => ({ street: 'e'.repeat(n), house: n >> 1, between: false }),
  approaches: [{ code: { js: `
function mirrorStretch(street, house, between) {
  let left = house;                                       //@ begin
  let right = between ? house + 1 : house;                //@ begin
  while (left >= 0 && right < street.length && street[left] === street[right]) {  //@ walk stop
    left--;                                               //@ walk
    right++;                                              //@ walk
  }
  return right - left - 1;                                //@ end
}
` } }],
}
