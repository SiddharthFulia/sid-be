// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const ride = (r, n) => [r.int(0, n - 1), r.int(0, n - 1)]
export default {
  level: 'easy',
  sections: ['arrays'],
  call: {
    name: 'shorterWays',
    takes: {
      pieces: { type: 'int[]', label: 'Metres to the next camp', min: 1, max: 1000000000, least: 2, upTo: 120000, most: 8 },
      rides: { type: 'int[][]', label: 'Rides [from, to]', min: 0, max: 119999, least: 1, upTo: 120000, most: 5, width: 2 },
    },
    gives: 'long[]',
    valid({ pieces, rides }) {
      for (const [a, b] of rides) if (a >= pieces.length || b >= pieces.length) return `There is no camp ${Math.max(a, b)}. The last one is ${pieces.length - 1}.`
    },
  },
  examples: [
    { in: { pieces: [4, 24, 2, 7, 5, 3], rides: [[1, 2], [5, 1], [4, 2], [3, 3]] }, out: [21, 7, 9, 0], why: 'From 1 to 2 there is one piece of 24 metres. The other direction has five pieces, but only 4 + 3 + 5 + 7 + 2 = 21 metres. From 5 to 1 it is 3 + 4 over camp 0, and from 4 back to 2 it is 7 + 2. The last ride ends where it begins.' },
    { in: { pieces: [8, 5], rides: [[0, 1], [1, 0]] }, out: [5, 5], why: 'With two camps there are still two directions. The second piece is the shorter one, there and back.' },
  ],
  hidden: [
    { name: 'Two camps', in: { pieces: [6, 11], rides: [[1, 0], [0, 0]] }, breaks: 'Forgetting that two pieces join the same two camps. The answers are 6 and 0.', catches: ['Forgets the last piece'] },
    { name: 'Both directions equally long', in: { pieces: [5, 3, 4, 4], rides: [[2, 0]] }, breaks: 'Asking for a shorter direction and finding none. Both have 8 metres, so the answer is 8.' },
    { name: 'The larger number first', in: { pieces: [3, 2, 6, 1, 9], rides: [[3, 1], [4, 0], [2, 1]] }, breaks: 'Subtracting without looking which camp comes first. A length below 0 is never right.', catches: ['Subtracts in the order of the ride'] },
    { name: 'One very long piece', in: { pieces: [1, 1, 1, 70, 1, 1, 1], rides: [[3, 4], [0, 5], [4, 2]] }, breaks: 'Counting pieces in place of metres. From 3 to 4 all six short pieces together are better than the long one.', catches: ['Takes the direction with fewer pieces'] },
    { name: 'There and back again', in: { pieces: [10, 20, 30], rides: [[0, 0], [1, 1], [2, 2]] }, breaks: 'Going once round the lake to get to the same camp. It is 0 each time.', catches: ['Rides once round to the same camp'] },
    { name: 'Long pieces', in: { pieces: [1000000000, 1000000000, 1000000000, 1000000000, 1000000000, 1], rides: [[0, 3], [1, 4], [5, 2]] }, breaks: 'Adding up in 32 bits. Three pieces are already more than 2,147,483,647.', catches: ['Adds up in 32 bits'] },
    { name: 'Forty camps', size: 40, make: (r, n) => ({ pieces: r.ints(n, 1, 99), rides: r.list(60, () => ride(r, n)) }), breaks: 'Being right only for rides that do not pass camp 0.', catches: ['Always rides clockwise', 'Forgets the last piece'] },
    { name: 'Largest size, by chance', size: 120000, make: 'random', breaks: 'Adding up piece by piece for each ride, 14 billion pieces in all.', catches: ['piece-by-piece'] },
    { name: 'Largest size, across the lake', size: 120000, make: 'worst', breaks: 'The same, with the longest pieces there are. Each direction has about 60 trillion metres.', catches: ['piece-by-piece', 'Adds up in 32 bits'] },
  ],
  random(r, n) {
    if (n) return { pieces: r.ints(n, 1, 1000000000), rides: r.list(n, () => ride(r, n)) }
    const camps = r.int(2, 7), pieces = r.ints(camps, 1, 9)
    if (r.chance(0.5)) pieces[r.int(0, camps - 1)] = r.int(20, 60)
    return { pieces, rides: r.list(r.int(1, 4), () => ride(r, camps)) }
  },
  worst: (n) => ({ pieces: Array(n).fill(1000000000), rides: range(0, n).map((i) => [i, (i + (n >> 1)) % n]) }),
  approaches: [{ code: { js: `
function shorterWays(pieces, rides) {
  const from = [0];                                  //@ zero
  for (const piece of pieces) {
    from.push(from[from.length - 1] + piece);        //@ totals
  }
  const ring = from.pop();                           //@ ring
  const answer = [];
  for (const [a, b] of rides) {
    const way = Math.abs(from[a] - from[b]);         //@ way
    answer.push(Math.min(way, ring - way));          //@ less
  }
  return answer;                                     //@ end
}
` } }],
}
