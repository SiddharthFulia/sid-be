// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const platformsOf = (n) => `${n} ${n === 1 ? 'platform' : 'platforms'}`
export default {
  level: 'hard',
  sections: ['heaps', 'sorting'],
  call: {
    name: 'levelCosts',
    takes: {
      heights: { type: 'int[]', label: 'Heights of the platforms', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 10 },
      k: { type: 'int', label: 'Platforms for the dance k', min: 1, max: 100000, most: 10 },
    },
    gives: 'long[]',
    valid: ({ heights, k }) => (k > heights.length ? `Platforms for the dance k: the row has only ${platformsOf(heights.length)}, so k can be ${heights.length} at most.` : undefined),
  },
  examples: [
    { in: { heights: [4, 9, 5, 5, 12, 1, 6], k: 3 }, out: [5, 4, 7, 11, 11], why: 'For 4, 9, 5 the best height is 5: one turn for the 4, four turns for the 9. Their average is 6, and that would take 2 + 3 + 1 = 6 turns.' },
    { in: { heights: [3, 8, 1, 10], k: 4 }, out: [14], why: 'Any height from 3 to 8 is equally good. At 5, for example, the turns are 2 + 3 + 4 + 5 = 14.' },
    { in: { heights: [7, 2], k: 1 }, out: [0, 0], why: 'A single platform is always level.' },
  ],
  hidden: [
    { name: 'One platform', in: { heights: [5], k: 1 }, breaks: 'Reading the top of a half that is empty. With one platform there is no upper half.' },
    { name: 'An even group', in: { heights: [1, 2, 9, 10], k: 4 }, breaks: 'Leaving out one middle height although there are two. Both belong to a half here.', catches: ['Leaves a middle one out of an even group'] },
    { name: 'One stands far above the others', in: { heights: [1, 1, 1, 1, 100], k: 5 }, breaks: 'Going to the average, or halfway to the highest. Four platforms would have to move because of one.', catches: ['Goes to the average', 'Goes halfway between lowest and highest'] },
    { name: 'Level already', in: { heights: [6, 6, 6, 6], k: 2 }, breaks: 'Equal heights that are mixed up when one of them leaves. Nothing has to be turned at all.' },
    { name: 'The lowest one leaves', in: { heights: [1, 5, 6, 7, 8], k: 4 }, breaks: 'Sums that still hold a height that has left. The 1 lies deep in its heap when it goes.', catches: ['Settles the sums only at the top of a heap'] },
    { name: 'Falling heights', in: { heights: [9, 7, 4, 2, 1], k: 3 }, breaks: 'Using the heights of the last plan for the next one. Each group starts from the list.', catches: ['Really moves the platforms'] },
    { name: 'Middle place, not the middle height', in: { heights: [2, 9, 3, 8, 1], k: 3 }, breaks: 'Going to the height of the platform in the middle of the group, without sorting.', catches: ['Goes to the platform in the middle'] },
    { name: 'Highest and lowest', in: { heights: [0, 1000000000, 0, 1000000000, 0, 1000000000], k: 6 }, breaks: 'A total in 32 bits. Three pairs need 3,000,000,000 turns.', catches: ['Keeps the total in 32 bits'] },
    { name: 'Largest size, groups of three', size: 100000, make: (r, n) => ({ heights: r.ints(n, 0, 1000000000), k: 3 }), breaks: 'Small slips that need many groups: the border between the halves moves at almost every step.', catches: ['Settles the sums only at the top of a heap', 'Goes to the platform in the middle'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Sorting 50,000 heights again for each of the 50,001 groups.', catches: ['sort-each-group', 'Keeps the total in 32 bits'] },
    { name: 'Largest size, rising', size: 100000, make: (r, n) => ({ heights: range(0, n).map((i) => i * 10000), k: (n >> 1) - 1 }), want: ({ heights, k }) => { const half = (k - 1) / 2; return Array(heights.length - k + 1).fill(half * (half + 1) * 10000) }, breaks: 'Sorting anew, and heaps full of old entries: what leaves is always the lowest one, farthest from the top.', catches: ['sort-each-group', 'Keeps the total in 32 bits'] },
    { name: 'Largest size, one group', size: 100000, make: (r, n) => ({ heights: r.shuffle(range(0, n).map((i) => (i % 2 ? 1000000000 : 0))), k: n }), want: ({ k }) => [(k / 2) * 1000000000], breaks: 'A total in 32 bits. This is the largest there can be: 50,000 pairs of lowest and highest.', catches: ['Keeps the total in 32 bits'] },
  ],
  random: (r, n = r.int(1, 9)) => (n > 10 ? { heights: r.ints(n, 0, 1000000000), k: n >> 1 } : { heights: r.ints(n, 0, r.pick([3, 12, 20])), k: r.int(1, n) }),
  worst: (n) => ({ heights: Array.from({ length: n }, (_, i) => ((i * 7919) % 1000003) * 997), k: Math.max(1, n >> 1) }),
  approaches: [{ code: { js: `
function levelCosts(heights, k) {
  const n = heights.length, costs = [];
  const order = heights.map((_, i) => i).sort((a, b) => heights[a] - heights[b]);  //@ ranks
  const rank = new Array(n);                               //@ ranks
  for (let r = 0; r < n; r++) rank[order[r]] = r + 1;      //@ ranks
  const many = new Array(n + 1).fill(0), sums = new Array(n + 1).fill(0);  //@ ranks
  const change = (i, by) => {
    for (let r = rank[i]; r <= n; r += r & -r) {
      many[r] += by;
      sums[r] += by * heights[i];
    }
  };
  let total = 0, top = 1;
  while (top * 2 <= n) top *= 2;
  for (let i = 0; i < n; i++) {
    total += heights[i];                                   //@ enter
    change(i, 1);                                          //@ enter
    if (i >= k) {
      total -= heights[i - k];                             //@ leave
      change(i - k, -1);                                   //@ leave
    }
    if (i < k - 1) continue;
    let place = 0, low = 0, need = k >> 1;                 //@ walk
    for (let jump = top; jump > 0; jump >>= 1) {           //@ walk
      const to = place + jump;                             //@ walk
      if (to <= n && many[to] <= need) {                   //@ walk
        place = to;                                        //@ walk
        need -= many[to];                                  //@ walk
        low += sums[to];                                   //@ walk
      }
    }
    const middle = k % 2 ? heights[order[place]] : 0;      //@ cost
    costs.push(total - middle - 2 * low);                  //@ cost
  }
  return costs;                                            //@ end
}
` } }],
}
