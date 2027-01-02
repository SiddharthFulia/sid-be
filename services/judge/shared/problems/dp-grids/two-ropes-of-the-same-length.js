// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const sum = (xs) => xs.reduce((a, b) => a + b, 0)
export default {
  level: 'hard',
  sections: ['hashing'],
  call: {
    name: 'longestSwing',
    takes: { pieces: { type: 'int[]', label: 'Pieces of rope in meters', min: 1, max: 6000, least: 1, upTo: 22, most: 7 } },
    gives: 'int',
    valid: ({ pieces }) => (sum(pieces) > 6000 ? 'All pieces together have at most 6,000 meters.' : undefined),
  },
  examples: [
    { in: { pieces: [2, 4, 6, 3] }, out: 6, why: 'One rope is the piece of 6 meters, the other one is 2 + 4. The piece of 3 meters stays in the shed.' },
    { in: { pieces: [5, 4, 2, 4, 3] }, out: 9, why: '5 + 4 and 2 + 4 + 3. Here nothing is left over, and one rope has more knots than the other.' },
    { in: { pieces: [1, 3, 9] }, out: 0, why: 'Each piece is longer than all shorter ones together, so no two ropes are equal.' },
  ],
  hidden: [
    { name: 'A single piece', in: { pieces: [6000] }, breaks: 'Two ropes need at least two pieces. With one there is nothing to hang up, so the answer is 0.' },
    { name: 'Two pieces alike', in: { pieces: [8, 8] }, breaks: 'Giving the length of both ropes together. One rope has 8 meters.' },
    { name: 'Three pieces alike', in: { pieces: [5, 5, 5] }, breaks: 'Insisting on using every piece. 15 meters cannot be split evenly here, but two of the pieces can.', catches: ['Ties in every piece'] },
    { name: 'One very long piece', in: { pieces: [3, 5, 40, 2] }, breaks: 'Beginning with the longest piece. It has no partner and has to stay in the shed.', catches: ['Gives the longest piece to the shorter rope'] },
    { name: 'Half of everything can be reached', in: { pieces: [10, 5, 10, 4] }, breaks: 'Looking for one rope of about half the total length. 10 + 4 = 14 meters would be one, but the other two pieces do not make a second one.', catches: ['Looks for a sum up to half'] },
    { name: 'The newer pair is the shorter one', in: { pieces: [2, 9, 5, 7] }, breaks: 'Writing into the map without looking. A later way can lead to the same difference with a shorter pair.', catches: ['Overwrites a longer pair', 'Adds the whole piece to the shorter rope'] },
    { name: 'Each twice as long', in: { pieces: [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048] }, breaks: 'Taking a rope that has no partner. All sums of these twelve pieces are different, so there are no two equal ropes.', catches: ['Looks for a sum up to half'] },
    { name: 'Largest size, by chance', size: 22, make: 'random', breaks: 'Trying all three places for each of 22 pieces.', catches: ['every-place'] },
    { name: 'Largest size, all alike', size: 22, make: (r, n) => ({ pieces: r.list(n, () => Math.floor(6000 / n)) }), want: ({ pieces }) => pieces[0] * (pieces.length >> 1), breaks: 'Using a piece twice. Then the ropes get longer than half of all pieces together.', catches: ['every-place', 'Reads the table it writes to'] },
    { name: 'One piece against all others', size: 22, make: (r, n) => { const rest = r.list(n - 1, () => r.int(1, Math.floor(3000 / (n - 1)))); return { pieces: [...rest, sum(rest)] } }, want: ({ pieces }) => pieces.at(-1), breaks: 'Dropping large differences too early. The last piece makes up for everything that the other rope has more.', catches: ['every-place'] },
    { name: 'An odd number of large pieces', size: 21, make: (r, n) => ({ pieces: r.list(n, () => 2 * r.int(Math.floor(2000 / n), Math.floor(3000 / n)) - 1) }), breaks: 'Ties in all pieces, although an odd number of odd lengths can never be split evenly.', catches: ['every-place', 'Ties in every piece'] },
    { name: 'Long and short pieces', size: 22, make: (r, n) => ({ pieces: r.list(n, (i) => (i < 4 ? r.int(600, 1200) : r.int(1, Math.floor(1100 / n)))) }), breaks: 'Going by the longest piece. The short ones are not enough to make up for a wrong pair of long ones.', catches: ['every-place', 'Gives the longest piece to the shorter rope'] },
  ],
  random: (r, n) => ({ pieces: r.ints(n ?? r.int(1, 7), 1, n ? Math.floor(6000 / n) : 9) }),
  worst: (n) => ({ pieces: upTo(n).map((i) => 1 + ((i * 7) % 9)) }),
  approaches: [{ code: { js: `
function longestSwing(pieces) {
  let shorter = new Map([[0, 0]]);                         //@ begin
  for (const p of pieces) {                                //@ piece
    const after = new Map(shorter);
    for (const [d, s] of shorter) {
      after.set(d + p, Math.max(after.get(d + p) ?? 0, s));   //@ long
      const rest = Math.abs(d - p);
      after.set(rest, Math.max(after.get(rest) ?? 0, s + Math.min(d, p)));   //@ short
    }
    shorter = after;                                       //@ next
  }
  return shorter.get(0);                                   //@ end
}
` } }],
}
