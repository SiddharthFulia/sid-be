// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const from = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['bits'],
  call: {
    name: 'lampNumber',
    takes: { head: { type: 'list', label: 'Lamps, 1 for on', min: 0, max: 1, least: 1, upTo: 50, most: 10 } },
    gives: 'long',
  },
  examples: [
    { in: { head: [1, 0, 1, 1, 0] }, out: 22, why: 'From right to left the lamps are worth 1, 2, 4, 8 and 16. Those worth 16, 4 and 2 are on, and that makes 22.' },
    { in: { head: [0, 0, 1, 1] }, out: 3, why: 'The two lamps on the left are off and add nothing. The others are worth 2 and 1.' },
    { in: { head: [0, 0, 0] }, out: 0, why: 'All three lamps are off, so there is nothing to add.' },
  ],
  hidden: [
    { name: 'One lamp that is on', in: { head: [1] }, breaks: 'Doubling once more after the last lamp. A lamp with nobody to its right is worth 1, not 2.', catches: ['Doubles once more after the last lamp'] },
    { name: 'All lamps off', in: { head: [0, 0, 0, 0] }, breaks: 'Code that waits for the first lamp that is on, and never gets to one.' },
    { name: 'Off at the front', in: { head: [0, 0, 1, 0, 1, 1] }, breaks: 'Reading from the wrong end. Then the last lamp counts 32 and the two at the front count 1 and 2.', catches: ['Takes the first lamp for the one worth 1'] },
    { name: 'One on, seven off', in: { head: [1, 0, 0, 0, 0, 0, 0, 0] }, breaks: 'Doubling only at lamps that are on. Each lamp moves the ones before it up, also when it is off.', catches: ['Passes over lamps that are off', 'Takes the first lamp for the one worth 1'] },
    { name: 'The same from both sides', in: { head: [1, 1, 0, 1, 1] }, breaks: 'Reading the row as a number of our everyday system: this is 27, not 11,011.', catches: ['Reads the lamps as a decimal number'] },
    { name: '32 lamps, all on', in: { head: Array(32).fill(1) }, breaks: 'A signed number of 32 bits. All of its bits are set here, and that reads as −1.', catches: ['Counts in 32 bits'] },
    { name: '33 lamps, only the first on', in: { head: [1, ...Array(32).fill(0)] }, breaks: 'Any number of 32 bits, with or without a sign. The only bit falls out on the left and 0 is left.', catches: ['Counts in 32 bits'] },
    { name: 'Largest size, lamps by chance', size: 50, make: 'random', breaks: 'Keeping the running number in 32 bits although the result is given back in 64.', catches: ['Counts in 32 bits'] },
    { name: 'Largest size, all on', size: 50, make: (r, n) => ({ head: Array(n).fill(1) }), want: ({ head }) => 2 ** head.length - 1, breaks: 'Powers worked out with numbers that have a point and only 7 good digits. This result has 16 digits.', catches: ['Counts in 32 bits'] },
  ],
  random: (r, n = r.int(1, 10)) => ({ head: r.ints(n, 0, 1) }),
  worst: (n) => ({ head: from(0, n).map((i) => (i + 1) % 2) }),
  approaches: [{ code: { js: `
function lampNumber(head) {
  let number = 0;                                    //@ begin
  for (let node = head; node; node = node.next) {
    number = 2 * number + node.value;                //@ add
  }
  return number;                                     //@ end
}
` } }],
}
