// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['sorting', 'stacks-and-queues'],
  call: {
    name: 'paperForLabels',
    takes: { rods: { type: 'int[]', label: 'Lengths of the rods', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 8 } },
    gives: 'int',
  },
  examples: [
    { in: { rods: [2, 6, 4, 5, 3, 7] }, out: 401, why: 'There are 21 groups. The rod of 6 by itself needs 36, the group 6 4 5 needs 6 · 4 = 24, and the whole row 7 · 2 = 14.' },
    { in: { rods: [3, 3, 5] }, out: 82, why: 'The three rods need 9, 9 and 25. The groups of two need 3 · 3 and 5 · 3, and all three together 5 · 3 again.' },
    { in: { rods: [9100, 8700, 9900, 9400, 9800] }, out: 315099993, why: 'The 15 labels need 1,315,100,000. Take away 1,000,000,007 once, and 315,099,993 is left.' },
  ],
  hidden: [
    { name: 'A single rod', in: { rods: [7] }, breaks: 'Taking two rods at least for a group. One rod has a label too, a square of 49.' },
    { name: 'All rods alike', in: { rods: [3, 3, 3, 3] }, breaks: 'Counting the groups around each pair of a longest and a shortest rod: the same group comes up many times. And a product of two sums is not a sum of products.', catches: ['Counts groups with equal rods more than once', 'Multiplies the two sums'] },
    { name: 'Two lengths in turn', in: { rods: [5, 2, 5, 2, 5] }, breaks: 'Multiplying the first rod of a group by the last. And often two rods of a group are the shortest at the same time.', catches: ['Counts groups with equal rods more than once', 'Takes the two ends of each group'] },
    { name: 'A longer rod comes before a shorter one', in: { rods: [3, 4, 9, 1] }, breaks: 'Believing that the shortest rod always changes first. To the right of the cut a longer one comes first here.', catches: ['Always expects a shorter rod first'] },
    { name: 'The largest area in a small row', in: { rods: [1000000000, 999999999, 1000000000] }, breaks: 'Taking the remainder only at the end. The sum is almost 6 · 10^18, and numbers with a decimal point have lost its last digits by then.', catches: ['Takes the remainder only at the end'] },
    { name: 'More than 64 bits', in: { rods: [999999999, 1000000000, 1000000000, 800000000, 999999998] }, breaks: 'Adding up in 64 bits without remainders. The fifteen areas make more than 1.3 · 10^19, and only 9.2 · 10^18 fit.', catches: ['Takes the remainder only at the end', 'Leaves a remainder below 0'] },
    { name: 'A running sum starts again from small', in: { rods: [700000000, 1000000000, 900000000, 500000000, 500000000] }, breaks: 'Subtracting two running sums after their remainders were taken. The later one can be the smaller one, and then the result falls below 0.', catches: ['Leaves a remainder below 0'] },
    { name: 'One very short rod among long ones', in: { rods: [600000000, 700000000, 1000000000, 700000000, 999999999, 3, 700000000, 600000000] }, breaks: 'Returning a number below 0. In most languages the remainder of a negative number is negative too.', catches: ['Leaves a remainder below 0', 'Takes the remainder only at the end'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Looking at every group. 5 billion of them are too many in any language.', catches: ['every-group', 'Takes the remainder only at the end'] },
    { name: 'Largest size, longer and longer', size: 100000, make: (r, n) => ({ rods: range(0, n).map((i) => 1000000000 - n + i) }), breaks: 'Walking back over all rods that are shorter. Each rod is longer than all before it, so that is the whole way every time.', catches: ['every-group', 'Takes the remainder only at the end'] },
    { name: 'Largest size, shorter and shorter', size: 100000, make: (r, n) => ({ rods: range(0, n).map((i) => 1000000000 - i) }), breaks: 'Walking back over all rods that are longer, and the sum of 5 billion areas of 10^18 without a remainder.', catches: ['every-group', 'Takes the remainder only at the end'] },
    { name: 'Largest size, all alike', size: 100000, make: (r, n) => ({ rods: Array(n).fill(1000000000) }), breaks: 'Every group has the largest area that there is. A product of two sums of lengths is far beyond 64 bits here.', catches: ['every-group', 'Takes the remainder only at the end'] },
    { name: 'Largest size, further and further apart', size: 100000, make: (r, n) => ({ rods: range(0, n).map((i) => (i % 2 ? 500000000 + i : 500000000 - i)) }), breaks: 'Each rod is the longest or the shortest so far. In every group both change all the time, so nothing can be skipped.', catches: ['every-group', 'Takes the remainder only at the end'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ rods: r.ints(n, 1, n > 8 ? 1000000000 : r.pick([3, 9, 30])) }),
  worst: (n) => ({ rods: range(0, n).map((i) => (i % 2 ? 500000000 + i : 500000000 - i)) }),
  approaches: [{ code: { js: `
const MOD = 1000000007;

// a · b can have 60 bits, so multiply in two parts
function times(a, b) {
  return (((a * (b >>> 16)) % MOD) * 65536 + a * (b & 65535)) % MOD;
}

function paperForLabels(rods) {
  const n = rods.length;                              //@ squares
  let total = 0;                                      //@ squares
  for (const rod of rods) total = (total + times(rod, rod)) % MOD;  //@ squares
  const lows = new Float64Array(n + 1), highs = new Float64Array(n + 1);  //@ squares
  const areas = new Float64Array(n + 1);              //@ squares
  const parts = [[0, n]];                             //@ squares
  while (parts.length) {
    const [first, end] = parts.pop();
    if (end - first === 1) continue;
    const mid = (first + end) >> 1;                   //@ part
    parts.push([mid, end], [first, mid]);             //@ part
    let low = rods[mid], high = rods[mid];            //@ right
    lows[mid] = highs[mid] = areas[mid] = 0;          //@ right
    for (let i = mid; i < end; i++) {                 //@ right
      low = Math.min(low, rods[i]);                   //@ right
      high = Math.max(high, rods[i]);                 //@ right
      lows[i + 1] = lows[i] + low;                    //@ right
      highs[i + 1] = highs[i] + high;                 //@ right
      areas[i + 1] = areas[i] + times(low, high);     //@ right
    }
    low = high = rods[mid - 1];
    let shorter = mid, longer = mid;
    for (let i = mid - 1; i >= first; i--) {          //@ left
      low = Math.min(low, rods[i]);                   //@ left
      high = Math.max(high, rods[i]);                 //@ left
      while (shorter < end && rods[shorter] >= low) shorter++;  //@ left
      while (longer < end && rods[longer] <= high) longer++;  //@ left
      total += times(low, high) * (Math.min(shorter, longer) - mid);  //@ left
      total += areas[end] - areas[Math.max(shorter, longer)];  //@ left
      if (shorter < longer) {                         //@ left
        total += times(high, (lows[longer] - lows[shorter]) % MOD);  //@ small
      } else {
        total += times(low, (highs[shorter] - highs[longer]) % MOD);  //@ large
      }
      total %= MOD;                                   //@ left
    }
  }
  return total;                                       //@ end
}
` } }],
}
