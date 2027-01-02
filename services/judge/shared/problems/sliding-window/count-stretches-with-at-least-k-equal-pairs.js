// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['hashing'],
  call: {
    name: 'busyGroups',
    takes: {
      crops: { type: 'int[]', label: 'Vegetable of each garden', min: 1, max: 1000000000, least: 1, upTo: 200000, most: 9 },
      k: { type: 'int', label: 'Swaps at least k', min: 1, max: 1000000000, most: 36 },
    },
    gives: 'long',
  },
  examples: [
    { in: { crops: [4, 4, 2, 4, 2, 3, 2, 1], k: 3 }, out: 9, why: 'The shortest groups are 4, 4, 2, 4 and 2, 4, 2, 3, 2, with three swaps each. Every group that holds one of them has enough as well. That makes nine.' },
    { in: { crops: [7, 7, 7], k: 2 }, out: 1, why: 'Two neighbours make only one swap. All three together make three, which is more than needed.' },
    { in: { crops: [5, 9, 5, 9], k: 3 }, out: 0, why: 'Even all four gardens together make only two swaps.' },
  ],
  hidden: [
    { name: 'One garden', in: { crops: [12], k: 1 }, breaks: 'Pairing a garden with itself. A single garden has nobody to swap with.' },
    { name: 'One vegetable everywhere', in: { crops: [6, 6, 6, 6], k: 3 }, breaks: 'Counting one swap for each further garden. Three gardens with the same vegetable make three swaps, four make six.', catches: ['Puts two and two together', 'Counts one for each copy'] },
    { name: 'More than enough', in: { crops: [3, 8, 3, 3], k: 2 }, breaks: 'Waiting for exactly two swaps. With the third 3 the number jumps from one to three.', catches: ['Counts only groups with exactly k'] },
    { name: 'A stranger in front', in: { crops: [9, 1, 1], k: 1 }, breaks: 'Counting one group for each last garden. Two groups end at the last one here, with the 9 and without it.', catches: ['Counts one group for each end'] },
    { name: 'Two of three leave', in: { crops: [8, 8, 1, 5, 5, 5], k: 3 }, breaks: 'Taking off too many swaps when a garden leaves. The first 8 has one partner, not two, for it is no partner of itself.', catches: ['Takes off one swap too many'] },
    { name: 'Everybody grew something else', in: { crops: [5, 1, 4, 2, 3, 6], k: 1 }, breaks: 'Counting vegetables or gardens instead of swaps. Nobody has a partner here.' },
    { name: 'Far too many wanted', in: { crops: [2, 2, 2, 2, 2], k: 1000000000 }, breaks: 'Going on with the left border although there are never enough swaps. Ten is the most here.' },
    { name: 'Largest size, two alike at the ends', size: 200000, make: (r, n) => { const crops = range(0, n).map((i) => i + 1); crops[n - 1] = 1; return { crops, k: 1 } }, want: () => 1, breaks: 'Beginning anew at each garden. Nothing stops the walk before the end, so that is 20 billion steps.', catches: ['each-start'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Counting again from each garden on. About 14,000 gardens are needed each time until there are enough swaps.', catches: ['each-start', 'Counts in 32 bits'] },
    { name: 'Largest size, only beans, one swap', size: 200000, make: (r, n) => ({ crops: Array(n).fill(1000000000), k: 1 }), want: ({ crops: { length: n } }) => (n * (n - 1)) / 2, breaks: 'A counter with 32 bits. Every group of two or more counts, and that makes 19,999,900,000.', catches: ['Counts in 32 bits', 'Counts one group for each end'] },
    { name: 'Largest size, only beans, many swaps', size: 200000, make: (r, n) => ({ crops: Array(n).fill(77), k: 1000000000 }), want: ({ crops: { length: n } }) => ((n - 44721) * (n - 44720)) / 2, breaks: 'Adding up the swaps again for every group. It takes 44,722 gardens before there are enough.', catches: ['each-start', 'Counts one for each copy', 'Counts only groups with exactly k'] },
  ],
  random: (r, n = r.int(1, 9)) => (n > 9 ? { crops: r.ints(n, 1, 1000), k: n >> 1 } : { crops: r.ints(n, 1, r.pick([1, 2, 3, 4])), k: r.int(1, r.pick([2, 4, 8])) }),
  worst: (n) => ({ crops: range(0, n).map((i) => i + 1), k: 1 }),
  approaches: [{ code: { js: `
function busyGroups(crops, k) {
  const many = new Map();
  let left = 0, pairs = 0, total = 0;
  for (const crop of crops) {
    const same = many.get(crop) || 0;                //@ join
    pairs += same;                                   //@ join
    many.set(crop, same + 1);                        //@ join
    while (pairs >= k) {
      const stay = many.get(crops[left]) - 1;        //@ leave
      many.set(crops[left], stay);                   //@ leave
      pairs -= stay;                                 //@ leave
      left++;                                        //@ leave
    }
    total += left;                                   //@ count
  }
  return total;                                      //@ end
}
` } }],
}
