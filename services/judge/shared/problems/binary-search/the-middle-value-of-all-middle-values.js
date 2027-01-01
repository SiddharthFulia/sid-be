// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['arrays', 'range-queries'],
  call: {
    name: 'middleOfMiddles',
    takes: { points: { type: 'int[]', label: 'Points of each game', min: -1000000, max: 1000000, least: 1, upTo: 100000, most: 7 } },
    gives: 'int',
  },
  examples: [
    { in: { points: [1, 6, 3, 9, 4] }, out: 6, why: 'The 15 cards show 1, 3, 3, 4, 4, 4, six times 6 and three times 9. Number 8 of them is a 6, although the middle one of the five games is 4.' },
    { in: { points: [4, 9] }, out: 9, why: 'The cards are 4 and 9 for the single games and 9 for both together, since the larger of two counts. Of 4, 9, 9 the middle one is 9.' },
    { in: { points: [-2, 7, 0, -5] }, out: 0, why: 'The ten cards in order: −5, −2, 0, 0, 0, 0, 0, 7, 7, 7. Two stand in the middle, number 5 and number 6, and both are 0.' },
  ],
  hidden: [
    { name: 'A single game', in: { points: [-5] }, breaks: 'A search that begins at 0. The only card shows −5.' },
    { name: 'Two games, the better one first', in: { points: [8, 2] }, breaks: 'Taking the lower of two middle values, or the average of both. The cards are 8, 8 and 2.', catches: ['Takes the lower of two middle values', 'Takes the average of two middle values'] },
    { name: 'All points equal', in: { points: [3, 3, 3, 3] }, breaks: 'Asking for more than x instead of x or more. Then no card at all seems to reach 3.' },
    { name: 'Low games at both ends', in: { points: [1, 1, 5, 5, 2] }, breaks: 'Taking the middle of the whole list, which is 2. The two 5s stand further inside and lie in more stretches.', catches: ['Takes the middle value of the whole list', 'Keeps only different cards'] },
    { name: 'One high value behind equal ones', in: { points: [1, 1, 1, 1, 4] }, breaks: 'Keeping equal cards only once. 13 of the 15 cards show 1, and each of them counts.', catches: ['Keeps only different cards'] },
    { name: 'Just short of half', in: { points: [2, 9, 5, 7, 4, 3] }, breaks: 'Pairing a point of the path with itself. 9 of 21 cards show 7 or more and 11 are needed, but six empty stretches would make up for it.', catches: ['Counts each point with itself', 'Counts games instead of cards'] },
    { name: 'Eight hundred games', size: 800, make: (r, n) => ({ points: r.ints(n, -1000000, 1000000) }), breaks: 'Mixing up the number of games and the number of cards. There are 320,400 cards here.', catches: ['Counts games instead of cards', 'Takes the middle value of the whole list'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Going through all stretches, even if each takes only one addition. 5 billion for every guess are far too many.', catches: ['every-card', 'plus-and-minus'] },
    { name: 'Largest size, falling', size: 100000, make: 'worst', breaks: 'Keeping the games of each stretch sorted. Every new value is the lowest so far, and all others have to make room.', catches: ['every-card', 'plus-and-minus'] },
    { name: 'Largest size, low and high in turn', size: 100000, make: (r, n) => ({ points: range(0, n).map((i) => (i % 2 ? 1000000 : -1000000)) }), want: () => 1000000, breaks: 'The lower of two middle values. Every stretch with an even number of games has one of each, so it decides all of them.', catches: ['every-card', 'plus-and-minus'] },
    { name: 'Largest size, all alike', size: 100000, make: (r, n) => ({ points: Array(n).fill(r.int(-1000000, 1000000)) }), want: ({ points }) => points[0], breaks: 'Counting the cards in 32 bits. All 5,000,050,000 of them show the same value.', catches: ['every-card', 'plus-and-minus'] },
  ],
  random(r, n = r.int(1, 7)) {
    if (n > 7) return { points: r.ints(n, -1000000, 1000000) }
    return { points: r.ints(n, r.pick([0, 1, -9]), r.pick([3, 9])) }
  },
  worst(n) { return { points: range(0, n).map((i) => 900000 - 18 * i) } },
  approaches: [{ code: { js: `
function middleOfMiddles(points) {
  const n = points.length, values = [...points].sort((a, b) => a - b);   //@ begin
  const total = (n * (n + 1)) / 2;
  const need = total - Math.floor(total / 2);      //@ begin
  let lo = 0, hi = n - 1;
  while (lo < hi) {
    const guess = (lo + hi + 1) >> 1;              //@ guess
    if (countCards(points, values[guess]) >= need) lo = guess;   //@ enough
    else hi = guess - 1;                           //@ few
  }
  return values[lo];                               //@ done
}

function countCards(points, x) {
  let height = points.length, below = 1, many = 0;   //@ start
  const seen = new Uint32Array(2 * height + 1);    //@ start
  seen[height] = 1;                                //@ start
  for (const p of points) {
    if (p >= x) {
      height++;                                    //@ up
      below += seen[height];                       //@ up
    } else {
      below -= seen[height];                       //@ down
      height--;                                    //@ down
    }
    many += below;                                 //@ pairs
    seen[height]++;                                //@ note
    below++;                                       //@ note
  }
  return many;
}
` } }],
}
