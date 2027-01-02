// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const sum = (xs) => xs.reduce((a, b) => a + b, 0)
const MOST = 100000000
const allWithoutInside = ({ choirs }) => { const pairs = (n) => (BigInt(n) * BigInt(n - 1)) / 2n; return Number(choirs.reduce((left, c) => left - pairs(c), pairs(sum(choirs)))) }
export default {
  level: 'easy',
  sections: ['numbers'],
  call: {
    name: 'handshakes',
    takes: { choirs: { type: 'int[]', label: 'Singers in each choir', min: 1, max: MOST, least: 1, upTo: 200000, most: 6 } },
    gives: 'long',
    valid: ({ choirs }) => (sum(choirs) > MOST ? 'There may be at most 100,000,000 singers in all.' : undefined),
  },
  examples: [
    { in: { choirs: [3, 2, 4] }, out: 26, why: 'The first two choirs shake hands 3 · 2 = 6 times. Each of the 4 singers in the last choir greets the 5 others, which is 20 more.' },
    { in: { choirs: [5, 1] }, out: 5, why: 'The single singer greets the five of the other choir.' },
    { in: { choirs: [1, 1, 1, 1] }, out: 6, why: 'Four soloists, and every two of them shake hands.' },
    { in: { choirs: [7] }, out: 0, why: 'There is no other choir, so nobody shakes hands.' },
  ],
  hidden: [
    { name: 'Only one choir', in: { choirs: [100000000] }, breaks: 'Counting pairs inside a choir. They all know each other, however many they are.', catches: ['Lets everybody greet everybody'] },
    { name: 'Five soloists', in: { choirs: [1, 1, 1, 1, 1] }, breaks: 'Counting each handshake for both people. Five people make 10 pairs, not 20.', catches: ['Counts both hands'] },
    { name: 'Three of the same size', in: { choirs: [4, 4, 4] }, breaks: 'Taking choirs of the same size for the same choir, or leaving out the first with the last.', catches: ['Only greets the next choir'] },
    { name: 'Four different choirs', in: { choirs: [2, 9, 3, 5] }, breaks: 'Greeting only the choir that stands next in the list.', catches: ['Only greets the next choir', 'Counts choirs instead of singers'] },
    { name: 'Two large choirs', in: { choirs: [60000, 50000] }, breaks: 'A product in 32 bits. 3 billion does not fit, though both numbers are small.', catches: ['Multiplies in 32 bits'] },
    { name: 'One soloist and all the others', in: { choirs: [99999999, 1] }, breaks: 'Working out all pairs of singers in 32 bits, or going from singer to singer.', catches: ['Lets everybody greet everybody'] },
    { name: 'Half against half', in: { choirs: [50000000, 50000000] }, breaks: 'Numbers that are too small for 2,500 trillion handshakes.', catches: ['Multiplies in 32 bits', 'Counts both hands'] },
    { name: 'A thousand choirs', size: 1000, make: 'random', breaks: 'Anything that is right only for a few choirs.', catches: ['Only greets the next choir', 'Counts choirs instead of singers'] },
    { name: 'Largest size, 500 in each choir', size: 200000, make: (r, n) => ({ choirs: Array(n).fill(500) }), want: allWithoutInside, breaks: 'Taking every two choirs. There are 20 billion pairs of them.', catches: ['every-two-choirs', 'Multiplies in 32 bits'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', want: allWithoutInside, breaks: 'Taking every two choirs, whatever their sizes are.', catches: ['every-two-choirs'] },
  ],
  random: (r, n = r.int(1, 6)) => ({ choirs: Array.from({ length: n }, () => r.int(1, n > 6 ? 500 : 12)) }),
  worst: (n) => ({ choirs: Array(n).fill(500) }),
  approaches: [{ code: { js: `
function handshakes(choirs) {
  let inside = 0, count = 0;                     //@ start
  for (const choir of choirs) {
    count += inside * choir;                     //@ greet
    inside += choir;                             //@ join
  }
  return count;                                  //@ end
}
` } }],
}
