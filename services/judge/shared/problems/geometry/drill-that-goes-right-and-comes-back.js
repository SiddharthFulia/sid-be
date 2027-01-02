// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (p) => `(${p[0]}, ${p[1]})`.replaceAll('-', '−')
export default {
  level: 'hard',
  sections: ['dp-sequences', 'dp-grids'],
  call: {
    name: 'shortestTrip',
    takes: { holes: { type: 'int[][]', label: 'Places of the holes', min: -1000000, max: 1000000, least: 1, upTo: 2000, wide: 2, most: 7 } },
    gives: 'double',
    valid({ holes }) {
      if (holes.some((p) => p.length !== 2)) return 'Every hole needs exactly two numbers, x and y.'
      if (new Set(holes.map((p) => p[0])).size < holes.length) return 'Two holes have the same x.'
    },
  },
  examples: [
    { in: { holes: [[13, 3], [5, 9], [1, 6], [11, 0], [15, 3], [9, 0]] }, out: 34, why: 'Out over (5, 9) and (13, 3), which is 5 + 10 + 2. Back over (11, 0) and (9, 0), which is 5 + 2 + 10.' },
    { in: { holes: [[4, 5], [7, 1], [1, 1]] }, out: 16, why: 'With three holes there is no choice. The three strokes are 5, 5 and 6 long.' },
    { in: { holes: [[2, 5], [10, -1]] }, out: 20, why: 'Once there and once back, 10 each.' },
  ],
  hidden: [
    { name: 'A single hole', in: { holes: [[-4, 9]] }, breaks: 'Asking for a second hole. There is none, so the drill does not move.' },
    { name: 'Two holes', in: { holes: [[3, 4], [-3, -4]] }, breaks: 'Stopping at the last hole. The drill has to come back as well, so the 10 count twice.', catches: ['Forgets the last stroke of the second way'] },
    { name: 'The second hole close to the first', in: { holes: [[0, 0], [2, 0], [5, 6], [11, 5]] }, breaks: 'Going on with the nearer end. (5, 6) is closer to (2, 0), but then the other way has to go all the way from (0, 0) to the last hole.', catches: ['Gives each hole to the nearer end', 'Out through all holes, straight back'] },
    { name: 'All on one side of the line', in: { holes: [[-6, 0], [-3, 9], [0, 2], [2, 8], [5, 1], [8, 0]] }, breaks: 'Splitting the holes by the line from the first to the last. All of them lie above it, and two rows are shorter.', catches: ['Out above the line between the ends, back below'] },
    { name: 'The last hole listed first', in: { holes: [[9, 1], [0, 2], [2, 6], [4, 0], [7, 5]] }, breaks: 'Taking the first and the last entry of the list for the two ends. The list has no order, so sort it by x first.', catches: ['Takes the holes in the order of the list'] },
    { name: 'All in one straight row', in: { holes: [[-5, -4], [1, 4], [-2, 0], [4, 8], [7, 12]] }, breaks: 'Looking for a gain where there is none. However the holes are handed out, the trip is twice as long as the row.' },
    { name: 'Corners of the plate', in: { holes: [[-1000000, -1000000], [1000000, 1000000], [-999999, 1000000], [999999, -1000000], [0, 65536]] }, breaks: 'Squares of distances in 32 bits. Here they go up to 8 trillion.', catches: ['Squares in 32 bits'] },
    { name: 'Exactly 65,536 apart', in: { holes: [[0, 0], [65536, 65536], [131072, 0]] }, breaks: 'The same with a square that becomes exactly 0 in 32 bits. Two of the strokes seem to cost nothing.', catches: ['Squares in 32 bits'] },
    { name: 'Many short strokes', size: 44, make: (r, n) => ({ holes: range(0, n).map((i) => [i, i % 4 < 2 ? 0 : 1]) }), breaks: 'Rounding each stroke. Half of them are about 1.41 or 2.24 long, and with so many the small mistakes add up.', catches: ['Rounds every stroke to a whole number', 'every-split'] },
    { name: 'Forty holes', size: 40, make: (r, n) => ({ holes: r.shuffle(range(0, n).map((i) => [i * 3, r.int(0, 60)])) }), breaks: 'Trying every way to hand out the holes. Already here that is more than 100 billion trips.', catches: ['every-split'] },
    { name: 'Largest size, two rows', size: 2000, make: (r, n) => ({ holes: range(0, n).map((i) => [i * 5, r.chance(0.5) ? 1000 + r.int(0, 9) : r.int(0, 9)]) }), breaks: 'Going on with the nearer end. In the long run one way stays in the upper row and one in the lower row, and both ends of the trip decide how.', catches: ['every-split', 'Out through all holes, straight back'] },
    { name: 'Largest size, steep up and down', size: 2000, make: (r, n) => ({ holes: range(0, n).map((i) => [i - 1000, i % 2 ? 1000000 - r.int(0, 999) : r.int(0, 999) - 1000000]) }), breaks: 'Squares in 32 bits once more. Every second hole is at the other end of the plate, about 2 million away.', catches: ['every-split', 'Squares in 32 bits'] },
    { name: 'Largest size, by chance', size: 2000, make: 'random', breaks: 'Keeping just one pair of ways. Which one is best shows only later, and here that changes the trip again and again.', catches: ['every-split', 'Gives each hole to the nearer end', 'Out above the line between the ends, back below', 'Takes the holes in the order of the list'] },
  ],
  random(r, n) {
    if (n) { const step = Math.max(1, Math.floor(2000000 / n)); return { holes: r.shuffle(range(0, n).map((i) => [-1000000 + i * step + r.int(0, step - 1), r.int(-1000000, 1000000)])) } }
    return { holes: r.shuffle(range(0, 12)).slice(0, r.int(1, 7)).map((x) => [x, r.int(0, 9)]) }
  },
  worst: (n) => ({ holes: range(0, n).map((i) => [i, (i * 7919) % 1000]) }),
  approaches: [{ code: { js: `
function dist(p, q) {
  return Math.sqrt((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2);
}

function shortestTrip(holes) {
  const sorted = [...holes].sort((p, q) => p[0] - q[0]), n = sorted.length;
  if (n === 1) {
    return 0;                                                //@ alone
  }
  const walk = [0];                                          //@ walk
  for (let k = 1; k < n; k++) {
    walk.push(walk[k - 1] + dist(sorted[k - 1], sorted[k])); //@ walk
  }
  const best = [0, walk[1]];                                 //@ begin
  for (let j = 2; j < n; j++) {
    let least = Infinity;
    for (let i = 1; i < j; i++) {
      const sum = best[i] + walk[j - 1] - walk[i] + dist(sorted[i - 1], sorted[j]);
      if (sum < least) least = sum;                          //@ choose
    }
    best.push(least);                                        //@ choose
  }
  return best[n - 1] + dist(sorted[n - 2], sorted[n - 1]);   //@ close
}
` } }],
}
