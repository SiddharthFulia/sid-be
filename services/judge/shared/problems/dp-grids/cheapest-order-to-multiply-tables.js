// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'hard',
  sections: ['dp-advanced'],
  call: {
    name: 'leastWork',
    takes: { sizes: { type: 'int[]', label: 'Rows of A, then all columns', min: 1, max: 100, least: 2, upTo: 201, most: 6 } },
    gives: 'int',
  },
  examples: [
    { in: { sizes: [2, 1, 3, 5, 4] }, out: 43, why: 'Four tables: A 2×1, B 1×3, C 3×5, D 5×4. First B times C for 15, then D to it for 20, and A last for 8.' },
    { in: { sizes: [10, 2, 10, 2] }, out: 80, why: 'B times C first costs 2 · 10 · 2 = 40, then A times that 10 · 2 · 2 = 40. From the left it would be 200 + 200.' },
    { in: { sizes: [7, 9] }, out: 0, why: 'There is only one table, so nothing has to be multiplied.' },
  ],
  cases: [
    { name: 'Two tables, one way', in: { sizes: [3, 4, 5] } },
    { name: 'All sizes are equal', in: { sizes: [2, 2, 2, 2, 2] } },
    { name: 'From the left is right', in: { sizes: [1, 2, 3, 4, 5] } },
    { name: 'From the right is right', in: { sizes: [6, 5, 4, 3, 1] } },
    { name: 'Two pairs, then both together', in: { sizes: [5, 9, 1, 9, 5] } },
    { name: 'Two groups of different length', in: { sizes: [4, 6, 1, 5, 2, 7] } },
    { name: 'One narrow place in the middle', in: { sizes: [9, 8, 1, 8, 9, 9] } },
    { name: 'The cheapest first step is a trap', in: { sizes: [2, 1, 5, 3] } },
    { name: 'The largest size first is a trap', in: { sizes: [3, 9, 8, 1] } },
    { name: 'Narrow at both ends', in: { sizes: [1, 7, 6, 8, 1] } },
  ],
  large: [12, 200],
  random: (r, n) => ({ sizes: r.ints(n ? n + 1 : r.int(3, 6), 1, n ? 100 : 9) }),
  worst: (n) => ({ sizes: upTo(n + 1).map((i) => 10 + ((i * 37) % 91)) }),
  approaches: [{ code: { js: `
function leastWork(sizes) {
  const n = sizes.length - 1;
  const best = Array.from({ length: n }, () => new Array(n).fill(0));   //@ begin
  for (let size = 2; size <= n; size++) {        //@ size
    for (let i = 0; i + size <= n; i++) {
      const j = i + size - 1;
      let least = Infinity;
      for (let k = i; k < j; k++) {
        const last = sizes[i] * sizes[k + 1] * sizes[j + 1];
        least = Math.min(least, best[i][k] + best[k + 1][j] + last);   //@ split
      }
      best[i][j] = least;
    }
  }
  return best[0][n - 1];                         //@ end
}
` } }],
}
