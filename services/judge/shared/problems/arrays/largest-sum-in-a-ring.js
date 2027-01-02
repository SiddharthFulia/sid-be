// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['dp-sequences'],
  call: {
    name: 'bestRound',
    takes: { points: { type: 'int[]', label: 'Points per station', min: -10000, max: 10000, least: 1, upTo: 100000, most: 8 } },
    gives: 'int',
  },
  examples: [
    { in: { points: [5, -3, 2, -6, 1, 4] }, out: 10, why: 'Join at station 4, go over the seam and leave after station 0: 1 + 4 + 5 = 10. Without the seam 5 would be the most.' },
    { in: { points: [-4, -2, -7] }, out: -2, why: 'Every station takes points away. One has to be visited, and station 1 takes the fewest.' },
    { in: { points: [3, 8, -2, 6] }, out: 17, why: '6 + 3 + 8 = 17, everything except station 2. Going on for a second round is not allowed.' },
    { in: { points: [-2, 4, 3, -6, 1] }, out: 7, why: '4 + 3 = 7. Going over the seam would bring 1, but cost 2 at station 0.' },
  ],
  hidden: [
    { name: 'One station', in: { points: [6] }, breaks: 'Code that writes the list down twice and counts stations again.', catches: ['Writes the list down twice and counts stations again'] },
    { name: 'One station that takes', in: { points: [-3] }, breaks: 'Code that cuts everything out when all stations take points.', catches: ['Cuts everything out when all stations take points'] },
    { name: 'Two stations', in: { points: [4, -9] }, breaks: 'The smaller of two values where the larger one is meant, or the other way round.' },
    { name: 'Only gains, the whole round', in: { points: [2, 7, 1, 5] }, breaks: 'Code that joins a beginning and an end that overlap.', catches: ['Writes the list down twice and counts stations again', 'Joins a beginning and an end that overlap'] },
    { name: 'One loss in the middle', in: { points: [6, 1, -8, 3, 2] }, breaks: 'Code that does not look across the seam.', catches: ['Does not look across the seam'] },
    { name: 'The seam costs too much', in: { points: [-9, 5, 6, -1, -9] }, breaks: 'The smaller of two values where the larger one is meant, or the other way round.' },
    { name: 'Two losses with a gain between', in: { points: [7, -5, 1, -4, 8] }, breaks: 'Code that does not look across the seam.', catches: ['Does not look across the seam'] },
    { name: 'Only zeros and losses', in: { points: [-1, 0, -2, 0] }, breaks: 'The smaller of two values where the larger one is meant, or the other way round.' },
    { name: 'Largest numbers', in: { points: [10000, -10000, 10000, 10000] }, breaks: 'Code that joins a beginning and an end that overlap, or that writes the list down twice and counts stations again.', catches: ['Does not look across the seam', 'Writes the list down twice and counts stations again', 'Joins a beginning and an end that overlap'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Ways that are right but too slow. “Walk once around from every start” runs out of time here.', catches: ['once-around', 'Does not look across the seam'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Walk once around from every start” runs out of time here.', catches: ['once-around', 'Does not look across the seam', 'Writes the list down twice and counts stations again', 'Joins a beginning and an end that overlap'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ points: r.ints(n, n > 8 ? -10000 : -9, n > 8 ? 10000 : r.pick([-1, 6, 9])) }),
  worst: (n) => ({ points: Array.from({ length: n }, (_, i) => (i > n / 3 && i < n / 2 ? -9000 : 10000)) }),
  approaches: [{ code: { js: `
function bestRound(points) {
  let total = 0, high = 0, low = 0;             //@ begin
  let best = points[0], worst = points[0];      //@ begin
  for (const x of points) {
    total += x;                                 //@ take
    high = Math.max(high, 0) + x;               //@ keep
    low = Math.min(low, 0) + x;                 //@ keep
    best = Math.max(best, high);                //@ keep
    worst = Math.min(worst, low);               //@ keep
  }
  if (best < 0) return best;                    //@ losses
  return Math.max(best, total - worst);         //@ compare
}
` } }],
}
