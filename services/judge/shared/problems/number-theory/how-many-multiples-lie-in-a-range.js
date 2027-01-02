// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOST = 1000000000000000
const exactly = ({ first, last, gap }) => { const g = BigInt(gap), low = (a) => a / g - (a % g < 0n ? 1n : 0n); return Number(low(BigInt(last)) - low(BigInt(first) - 1n)) }
export default {
  level: 'easy',
  sections: ['numbers'],
  call: {
    name: 'flashesBetween',
    takes: {
      first: { type: 'long', label: 'First second', min: -MOST, max: MOST, most: 30 },
      last: { type: 'long', label: 'Last second', min: -MOST, max: MOST, most: 30 },
      gap: { type: 'int', label: 'Seconds between flashes', min: 1, max: 1000000000, most: 30 },
    },
    gives: 'long',
    valid: ({ first, last }) => (first <= last ? undefined : 'The last second must not lie before the first one.'),
  },
  examples: [
    { in: { first: -6, last: 9, gap: 4 }, out: 4, why: 'The flashes come at −4, 0, 4 and 8. The next ones on both sides, −8 and 12, lie outside.' },
    { in: { first: 5, last: 15, gap: 5 }, out: 3, why: '5, 10 and 15. Both ends are flashes, and both count.' },
    { in: { first: 7, last: 9, gap: 10 }, out: 0, why: 'The time is too short. The star flashes at 0 and then at 10.' },
    { in: { first: -11, last: -3, gap: 4 }, out: 2, why: 'Only −8 and −4. The flash at −12 is over by then.' },
  ],
  hidden: [
    { name: 'One second with a flash', in: { first: 12, last: 12, gap: 6 }, breaks: 'Dividing the length of the time by `gap`. This length is 0, and still there is a flash.', catches: ['Divides the length of the time', 'Divides the number of seconds', 'Takes away the flash at first'] },
    { name: 'One dark second', in: { first: 7, last: 7, gap: 5 }, breaks: 'Adding 1 in every case because the first flash counts. There is no flash here.', catches: ['Always adds 1 for the beginning'] },
    { name: 'It begins with the clock', in: { first: 0, last: 10, gap: 4 }, breaks: 'Rounding −1 / 4 to 0. Then the flash at 0 counts as one before the beginning and is missing.', catches: ['Rounds towards 0', 'Takes away the flash at first'] },
    { name: 'It ends with the clock', in: { first: -9, last: 0, gap: 5 }, breaks: 'Counting the flashes before and after 0 apart from each other. The one at 0 is in neither group.', catches: ['Forgets the flash at 0'] },
    { name: 'Long before the clock', in: { first: -21, last: -15, gap: 5 }, breaks: 'Rounding towards 0. −22 / 5 becomes −4, so the flash at −20 counts as over although somebody is watching.', catches: ['Rounds towards 0'] },
    { name: 'A flash at both ends', in: { first: -6, last: 6, gap: 3 }, breaks: 'Dividing 12 seconds by 3, or taking away the flash at the beginning. There are five flashes and four gaps.', catches: ['Divides the length of the time', 'Takes away the flash at first', 'Forgets the flash at 0'] },
    { name: 'Nothing to see', in: { first: 3, last: 19, gap: 20 }, breaks: 'Adding 1 for a flash at the beginning that is not there. The time lies between two flashes.', catches: ['Always adds 1 for the beginning'] },
    { name: 'A flash every second', in: { first: -3, last: 4, gap: 1 }, breaks: 'Leaving out the 0, or one of the two ends. Each of the eight seconds has a flash.', catches: ['Forgets the flash at 0', 'Divides the length of the time', 'Takes away the flash at first'] },
    { name: 'The earliest second', in: { first: -MOST, last: -MOST, gap: 1000000000 }, breaks: 'Rounding the second before it towards 0. It lands on the flash itself, and nothing is left.', catches: ['Rounds towards 0', 'Takes away the flash at first'] },
    { name: 'The latest second', in: { first: MOST, last: MOST, gap: 1000000000 }, breaks: 'Keeping the times in 32 bits, or dividing a length of 0. A flash comes exactly at this second.', catches: ['Divides the length of the time', 'Divides the number of seconds'] },
    { name: 'The longest time', size: MOST, make: (r, n) => ({ first: -n, last: n, gap: 1 }), want: exactly, breaks: 'Going second by second. Two quadrillion steps take weeks, and the answer needs 64 bits.', catches: ['second-by-second', 'Forgets the flash at 0'] },
    { name: 'The longest gap', size: MOST, make: (r, n) => ({ first: -n, last: n, gap: 1000000000 }), want: exactly, breaks: 'Going second by second, though there are only 2,000,001 flashes in all this time.', catches: ['second-by-second', 'Divides the length of the time'] },
    { name: 'A long time, by chance', size: MOST, make: 'random', want: exactly, breaks: 'Going second by second, and every rounding that is only right on one side of 0.', catches: ['second-by-second'] },
  ],
  random: (r, n) => {
    if (n) { const half = Math.floor(n / 2); return { first: -r.int(half, n), last: r.int(half, n), gap: r.int(1, Math.min(1000000000, n)) } }
    const first = r.int(-14, 12)
    return { first, last: first + r.int(0, 14), gap: r.int(1, 8) }
  },
  worst: (n) => ({ first: -(n >> 1), last: n - 1 - (n >> 1), gap: 3 }),
  approaches: [{ code: { js: `
function flashesBetween(first, last, gap) {
  const upTo = Math.floor(last / gap);             //@ upto
  const tooEarly = Math.floor((first - 1) / gap);  //@ before
  return upTo - tooEarly;                          //@ end
}
` } }],
}
