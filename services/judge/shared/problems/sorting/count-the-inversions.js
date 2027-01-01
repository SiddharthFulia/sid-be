// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['offline-methods'],
  call: {
    name: 'countWrongPairs',
    takes: { nums: { type: 'int[]', label: 'Numbers', min: -1000000000, max: 1000000000, least: 0, upTo: 100000, most: 8 } },
    gives: 'long',
  },
  examples: [
    { in: { nums: [4, 6, 1, 4, 2, 3] }, out: 9, why: 'The first 4 stands before 1, 2 and 3, the 6 before 1, 4, 2 and 3, the second 4 before 2 and 3. That makes 3 + 4 + 2 = 9.' },
    { in: { nums: [1, 2, 2, 5] }, out: 0, why: 'The list is sorted. The two 2 are equal, so they are not in the wrong order.' },
    { in: { nums: [9, 5, 1] }, out: 3, why: 'Every pair is in the wrong order, and three numbers make three pairs.' },
  ],
  cases: [
    { name: 'Empty list', in: { nums: [] } },
    { name: 'One number', in: { nums: [5] } },
    { name: 'All the same', in: { nums: [2, 2, 2, 2, 2] } },
    { name: 'Falling all the way', in: { nums: [8, 7, 5, 4, 2, 1, 0] } },
    { name: 'Only the first is out of place', in: { nums: [9, 1, 2, 3, 4, 5] } },
    { name: 'Two sorted halves', in: { nums: [2, 5, 7, 1, 5, 6] } },
    { name: 'Smallest and largest values', in: { nums: [1000000000, -1000000000, 0, -1000000000] } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(0, 8)) { const most = n > 8 ? 1000000000 : r.pick([4, 9, 30]); return { nums: r.ints(n, r.chance(0.6) ? 0 : -most, most) } },
  worst: (n) => ({ nums: Array.from({ length: n }, (_, i) => n - i) }),
  approaches: [{ code: { js: `
function countWrongPairs(nums) {
  const order = [...new Set(nums)].sort((a, b) => a - b);   //@ ranks
  const ranks = new Map(order.map((x, i) => [x, i + 1]));   //@ ranks
  const tree = Array(order.length + 1).fill(0);  //@ ranks
  let count = 0;
  nums.forEach((x, i) => {
    let upTo = 0;                                //@ ask
    for (let r = ranks.get(x); r > 0; r -= r & -r) {   //@ ask
      upTo += tree[r];                           //@ ask
    }
    count += i - upTo;                           //@ ask
    for (let r = ranks.get(x); r < tree.length; r += r & -r) {   //@ add
      tree[r]++;                                 //@ add
    }
  });
  return count;                                  //@ end
}
` } }],
}
