// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['binary-search', 'two-pointers'],
  call: {
    name: 'waysToShare',
    takes: { parcels: { type: 'int[]', label: 'Parcels for each house', min: 0, max: 10000, least: 3, upTo: 200000, most: 8 } },
    gives: 'long',
  },
  examples: [
    { in: { parcels: [2, 3, 0, 4, 2, 4, 2] }, out: 5, why: 'The couriers can carry 2, 3 and 12 parcels, or 2, 7 and 8, or 5, 6 and 6. The first and the last of these work in two ways each, because the house without parcels can go to the courier before it or to the one behind it.' },
    { in: { parcels: [6, 1, 2, 1] }, out: 0, why: 'The first house alone has more parcels than all the others together, and it always goes to the first courier.' },
    { in: { parcels: [0, 0, 0, 0] }, out: 3, why: 'Nobody carries anything, so every way counts. One of the three couriers gets two houses, the others one each.' },
  ],
  hidden: [
    { name: 'Two couriers with the same load', in: { parcels: [7, 7, 9] }, breaks: 'Asking for a larger load each time. Two equal loads are allowed, and here there is no other way.', catches: ['Asks for more each time'] },
    { name: 'Nothing at the beginning', in: { parcels: [0, 0, 3, 1, 5] }, breaks: 'Letting the second cut stand right at the first one. With a first load of 0 a courier without a house looks fine.', catches: ['Lets the second courier go without a house'] },
    { name: 'A street without parcels', in: { parcels: [0, 0, 0, 0, 0] }, breaks: 'Letting a cut stand behind the last house. All loads are 0, so only the rule that everybody gets a house forbids it.', catches: ['Lets the third courier go without a house', 'Lets the second courier go without a house'] },
    { name: 'Houses without parcels in between', in: { parcels: [2, 3, 0, 0, 0, 3] }, breaks: 'Halving until some cut with the right total is found and stopping there. Four cuts have the same total here.', catches: ['Stops at the first cut with the right total'] },
    { name: 'The heavy houses come first', in: { parcels: [9, 7, 1, 1, 6] }, breaks: 'Subtracting the two ends of the block without asking whether there is a block. Here the lower end lies above the upper one.', catches: ['Counts less than nothing'] },
    { name: 'One heavy house at the end', in: { parcels: [1, 1, 1, 1, 1, 60] }, breaks: 'Counting only one second cut for each first one. The last courier can take any load here, so several fit.', catches: ['Counts one second cut for each first one'] },
    { name: 'Largest size, no parcels at all', size: 200000, make: (r, n) => ({ parcels: Array(n).fill(0) }), want: ({ parcels: { length: n } }) => ((n - 1) * (n - 2)) / 2, breaks: 'A counter with 32 bits, and trying all pairs of cuts. Every single one of the 20 billion counts.', catches: ['every-pair', 'Counts in 32 bits', 'Stops at the first cut with the right total'] },
    { name: 'Largest size, 10,000 everywhere', size: 200000, make: (r, n) => ({ parcels: Array(n).fill(10000) }), breaks: 'Doubling a total of 2 billion in a signed number of 32 bits. It turns negative, and the bound for the second cut with it.', catches: ['every-pair', 'Counts in 32 bits', 'Asks for more each time'] },
    { name: 'Largest size, growing', size: 200000, make: (r, n) => ({ parcels: r.ints(n, 0, 10000).sort((a, b) => a - b) }), breaks: 'Walking from the first cut to the second again for each place, and a counter with 32 bits: there are more than 7 billion ways.', catches: ['every-pair', 'Counts in 32 bits'] },
    { name: 'Largest size, falling', size: 200000, make: (r, n) => ({ parcels: r.ints(n, 0, 10000).sort((a, b) => b - a) }), breaks: 'The heavy houses stand in front, so for most first cuts there is no second one, and the ends of the block cross.', catches: ['every-pair', 'Counts less than nothing'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Trying every pair of cuts: about 10 billion looks, even when each row ends as soon as the middle is too heavy.', catches: ['every-pair', 'Asks for more each time'] },
  ],
  random: (r, n = r.int(3, 8)) => ({ parcels: n > 8 ? r.ints(n, 0, 10000) : r.list(n, () => (r.chance(0.3) ? 0 : r.int(0, 5))) }),
  worst: (n) => ({ parcels: Array(n).fill(0) }),
  approaches: [{ code: { js: `
function waysToShare(parcels) {
  const n = parcels.length, sums = [0];
  for (let i = 0; i < n; i++) sums.push(sums[i] + parcels[i]);             //@ sums
  let low = 1, high = 1, ways = 0;                                         //@ sums
  for (let first = 1; first < n - 1; first++) {
    const left = sums[first];                                              //@ low
    if (low <= first) low = first + 1;                                     //@ low
    while (low < n && sums[low] - left < left) low++;                      //@ low golow
    while (high < n && sums[high] - left <= sums[n] - sums[high]) high++;  //@ high gohigh
    if (high > low) ways += high - low;                                    //@ high count
  }
  return ways;                                                             //@ end
}
` } }],
}
