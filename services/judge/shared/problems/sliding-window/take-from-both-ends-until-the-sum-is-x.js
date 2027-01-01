// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const sum = (list) => list.reduce((a, b) => a + b, 0)
export default {
  level: 'medium',
  sections: ['hashing', 'two-pointers'],
  call: {
    name: 'fewestWagons',
    takes: {
      wagons: { type: 'int[]', label: 'Weight of each wagon', min: 1, max: 100000, least: 1, upTo: 200000, most: 8 },
      x: { type: 'long', label: 'Load x', min: 1, max: 20000000000, most: 999 },
    },
    gives: 'int',
  },
  examples: [
    { in: { wagons: [7, 4, 6, 3, 7, 1, 2], x: 13 }, out: 3, why: 'The wagons 7 and 4 in front and the 2 at the back weigh 13. Four from the back, 2 + 1 + 7 + 3, weigh 13 too, but that is one wagon more.' },
    { in: { wagons: [4, 2, 9, 5], x: 2 }, out: -1, why: 'The wagon with weight 2 stands in the middle. Whoever wants it has to take the 4 first, and that is too much already.' },
    { in: { wagons: [3, 1, 3], x: 7 }, out: 3, why: 'The whole train weighs 7, so all three wagons go.' },
  ],
  hidden: [
    { name: 'One wagon with the right weight', in: { wagons: [1], x: 1 }, breaks: 'Treating “nothing stays on the track” as “not found”. The empty rest is a good one.', catches: ['Forgets that nothing may stay'] },
    { name: 'One wagon that is too heavy', in: { wagons: [8], x: 5 }, breaks: 'Returning 1 as soon as the load is reached or passed. It has to be exact.', catches: ['Is content with more than x'] },
    { name: 'The right wagon in the middle', in: { wagons: [5, 6, 2, 9, 7], x: 8 }, breaks: 'Looking for any stretch that weighs x. The 6 and the 2 do, but nobody can reach them from an end.', catches: ['Takes any stretch that weighs x'] },
    { name: 'Everything from the back', in: { wagons: [9, 8, 1, 1, 3], x: 5 }, breaks: 'Going for the heavier end each time. The 9 in front is too much from the start.', catches: ['Always takes the heavier end', 'Takes from the front only'] },
    { name: 'More than the whole train', in: { wagons: [3, 5], x: 11 }, breaks: 'Counting a wagon from both sides. 3 from the front and 3 + 5 from the back would make 11.', catches: ['Counts a wagon from both sides'] },
    { name: 'Twice the only wagon', in: { wagons: [6], x: 12 }, breaks: 'The same with one wagon: uncoupled in front and at the back it would count double.', catches: ['Counts a wagon from both sides'] },
    { name: 'All wagons alike', in: { wagons: [2, 2, 2, 2], x: 10 }, breaks: 'Two sums that overlap. Four wagons weigh 8, and a load of 10 needs one that is not there.', catches: ['Counts a wagon from both sides'] },
    { name: 'The whole train and no less', in: { wagons: [2, 6, 2, 6], x: 16 }, breaks: 'A window that must hold at least one wagon. Here all four have to go.', catches: ['Forgets that nothing may stay'] },
    { name: 'Many ways, one is short', in: { wagons: [1, 1, 1, 1, 1, 5], x: 5 }, breaks: 'Keeping the shortest stretch that fits. The 5 alone may stay, then five wagons go, but taking the 5 is one wagon.', catches: ['Keeps the shortest rest'] },
    { name: 'Largest size, a small load', size: 200000, make: (r, n) => { const wagons = r.ints(n, 50000, 100000); return { wagons, x: wagons[0] + wagons[1] + wagons[n - 1] } }, breaks: 'Adding up the train in 32 bits. It weighs about 15 billion, and the rest is counted from there.', catches: ['Adds up in 32 bits'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Trying each number of wagons in front with each number at the back.', catches: ['front-and-back', 'Adds up in 32 bits', 'Always takes the heavier end'] },
    { name: 'Largest size, nothing may stay', size: 200000, make: (r, n) => ({ wagons: Array(n).fill(100000), x: 100000 * n }), want: ({ wagons }) => wagons.length, breaks: 'The largest sum there is, 20 billion, in a number with 32 bits.', catches: ['front-and-back', 'Adds up in 32 bits', 'Forgets that nothing may stay'] },
    { name: 'Largest size, one too few', size: 200000, make: 'worst', want: () => -1, breaks: 'Trying all pairs of ends, although no one fits. All sums are even and x is odd.', catches: ['front-and-back'] },
  ],
  random: (r, n = r.int(1, 8)) => {
    const big = n > 8, wagons = r.ints(n, 1, big ? 100000 : r.pick([3, 6, 9])), stay = big ? Math.floor(n / 10) : r.int(0, n - 1), first = r.int(0, n - stay)
    const x = sum(wagons) - sum(wagons.slice(first, first + stay))
    return { wagons, x: !big && r.chance(0.25) ? r.int(1, sum(wagons) + 4) : x }
  },
  worst: (n) => ({ wagons: Array(n).fill(2), x: 2 * n - 1 }),
  approaches: [{ code: { js: `
function fewestWagons(wagons, x) {
  let rest = -x, left = 0, inside = 0, best = -1;    //@ begin
  for (const weight of wagons) rest += weight;       //@ begin
  if (rest < 0) return -1;                           //@ short
  for (let right = 0; right < wagons.length; right++) {
    inside += wagons[right];                         //@ join
    while (inside > rest) {
      inside -= wagons[left];                        //@ leave
      left++;                                        //@ leave
    }
    const long = right - left + 1;
    if (inside === rest && long > best) best = long; //@ hit
  }
  return best >= 0 ? wagons.length - best : -1;      //@ end
}
` } }],
}
