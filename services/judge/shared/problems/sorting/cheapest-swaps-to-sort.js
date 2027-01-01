// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const sumOf = (xs) => xs.reduce((a, b) => a + b, 0)
export default {
  level: 'hard',
  sections: ['graph-search', 'greedy'],
  call: {
    name: 'lowestPrice',
    takes: { statues: { type: 'int[]', label: 'Weights from left to right', min: 1, max: 1000000000, least: 1, upTo: 200000, most: 8 } },
    gives: 'long',
    valid: ({ statues }) => (new Set(statues).size === statues.length ? undefined : 'No two statues may weigh the same.'),
  },
  examples: [
    { in: { statues: [12, 3, 47, 50, 44, 40] }, out: 251, why: 'Swapping 12 and 3 costs 15. The four heavy ones cost 236 more, if the light 3 comes over, takes part in each swap and goes home at the end.' },
    { in: { statues: [14, 6, 20, 17] }, out: 57, why: 'Two swaps do it, 14 with 6 and 20 with 17. Together that is 20 + 37.' },
    { in: { statues: [5, 11, 19] }, out: 0, why: 'All three stand rightly, so nothing is lifted.' },
  ],
  hidden: [
    { name: 'A single statue', in: { statues: [42] }, breaks: 'Charging for a statue that has nobody to change places with. It stands rightly and costs nothing.' },
    { name: 'All four in one ring', in: { statues: [9, 21, 7, 16] }, breaks: 'Putting the right statue on each place from the left. The heavy 21 is then lifted twice, where the light 7 could do it.', catches: ['Fills the places from left to right'] },
    { name: 'Help that is too dear', in: { statues: [8, 31, 30] }, breaks: 'Fetching the lightest statue in any case. 30 and 31 need one swap, and no helper makes that cheaper.', catches: ['Always borrows the lightest of all'] },
    { name: 'The lightest one comes to help', in: { statues: [1, 91, 92, 93, 90] }, breaks: 'Staying inside the ring of four heavy statues. 1 costs next to nothing, even with the way there and back.', catches: ['Never borrows the lightest of all', 'Fills the places from left to right'] },
    { name: 'The way back has a price', in: { statues: [10, 23, 25, 27, 21] }, breaks: 'Forgetting that the helper has to go home. With the way back the help costs 167 and not 136, and the four do it alone for 138.', catches: ['Leaves the helper where it is', 'Always borrows the lightest of all'] },
    { name: 'One ring needs help, one does not', in: { statues: [10, 12, 13, 11, 61, 63, 60, 62] }, breaks: 'Deciding once for the whole row. The light ring of three works alone, and the heavy ring of four borrows the 10.', catches: ['Decides once for the whole row', 'Never borrows the lightest of all', 'Always borrows the lightest of all'] },
    { name: 'A pair and a heavy ring', in: { statues: [2, 19, 15, 72, 73, 74, 71] }, breaks: 'Taking the helper to all rings or to none. 15 and 19 need one swap, and only the four behind them want the 2.', catches: ['Decides once for the whole row', 'Never borrows the lightest of all', 'Always borrows the lightest of all'] },
    { name: 'Three of the heaviest', in: { statues: [1000000000, 999999998, 999999999] }, breaks: 'Adding up in 32 bits. Four lifts of about a billion make 3,999,999,995, and that no longer fits.' },
    { name: 'Lightest and heaviest', in: { statues: [1000000000, 1, 2] }, breaks: 'Lifting the billion twice. The 1 moves from place to place, and the heavy one flies only a single time.', catches: ['Fills the places from left to right'] },
    { name: 'Already in order', in: { statues: [2, 3, 5, 8, 13] }, breaks: 'Adding the price of a helper for statues that do not have to move.' },
    { name: 'Two thousand by chance', size: 2000, make: (r, n) => ({ statues: [1, ...r.shuffle(r.list(n - 1, (i) => 400000 + 7 * i + r.int(0, 6)))] }), breaks: 'Never fetching the 1. It stands at home, and every larger ring is cheaper with it.', catches: ['Never borrows the lightest of all', 'Fills the places from left to right'] },
    { name: 'Many pairs and one long ring', size: 2000, make: (r, n) => { const pairs = (n - 1) >> 2, w = r.list(n - 1, (i) => 200000 + 9 * i + r.int(0, 8)), long = w.slice(2 * pairs); return { statues: [1, ...w.slice(0, 2 * pairs).map((_, i) => w[i ^ 1]), ...long.slice(1), long[0]] } }, breaks: 'One decision for the whole row. 499 pairs need no helper, and the ring of 1,001 saves more than 200 million with one.', catches: ['Decides once for the whole row', 'Never borrows the lightest of all', 'Always borrows the lightest of all'] },
    { name: 'Largest size, one ring of heavy ones', size: 200000, make: (r, n) => ({ statues: r.list(n, (i) => 1000000000 - ((2 * n - 2 - i) % n)) }), want: ({ statues }) => sumOf(statues) + (statues.length - 2) * statues.reduce((a, b) => Math.min(a, b)), breaks: 'Searching the row for each statue that is needed next. And the price is about 400 trillion, far more than 32 bits.', catches: ['make-the-swaps'] },
    { name: 'Largest size, backwards', size: 200000, make: (r, n) => ({ statues: r.list(n, (i) => 3 * (n - i) + 1) }), want: ({ statues }) => sumOf(statues), breaks: 'Copying or searching the whole row for every ring. Here there are 100,000 rings of two.', catches: ['make-the-swaps'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Searching the row for every statue: 200,000 searches of 100,000 places on average.', catches: ['make-the-swaps'] },
  ],
  random(r, n = r.int(1, 8)) {
    if (n > 8) return { statues: r.shuffle(r.list(n, (i) => 4000 * i + r.int(1, 4000))) }
    const from = r.pick([3, 10, 10, 30, 60]), heavy = r.list(n - 1, (i) => from + 3 * i + r.int(0, 2)), light = r.int(1, 2 + (from >> 2))
    if (n > 6 && r.chance(0.5)) { const [a, b, c, ...rest] = heavy; return { statues: [light, b, a, ...rest, c] } }
    return { statues: r.chance(0.5) ? r.shuffle([light, ...heavy]) : [light, ...r.shuffle(heavy)] }
  },
  worst: (n) => ({ statues: Array.from({ length: n }, (_, i) => (i === n - 1 ? 1 : i + 2)) }),
  approaches: [{ code: { js: `
function lowestPrice(statues) {
  const n = statues.length;                              //@ sort
  const order = [...statues.keys()].sort((a, b) => statues[a] - statues[b]);   //@ sort
  const lightest = statues[order[0]], seen = new Array(n).fill(false);   //@ sort
  let total = 0;                                         //@ sort
  for (let start = 0; start < n; start++) {
    if (seen[start]) continue;
    let sum = 0, least = statues[start], size = 0;       //@ ring
    for (let place = start; !seen[place]; place = order[place]) {   //@ ring
      seen[place] = true;                                //@ ring
      sum += statues[place];                             //@ ring
      least = Math.min(least, statues[place]);           //@ ring
      size++;                                            //@ ring
    }
    const own = sum + (size - 2) * least;                //@ own
    const lent = sum + least + (size + 1) * lightest;    //@ lent
    total += Math.min(own, lent);                        //@ add
  }
  return total;                                          //@ end
}
` } }],
}
