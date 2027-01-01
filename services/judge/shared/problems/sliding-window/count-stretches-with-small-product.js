// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'countGroups',
    takes: {
      lenses: { type: 'int[]', label: 'Lenses', min: 1, max: 1000, least: 1, upTo: 100000, most: 9 },
      limit: { type: 'int', label: 'Limit', min: 0, max: 1000000 },
    },
    gives: 'long',
  },
  examples: [
    { in: { lenses: [3, 2, 1, 5, 2, 1], limit: 10 }, out: 11, why: 'All six single lenses, 3 · 2, 2 · 1, 1 · 5, the 2 · 1 at the end, and 3 · 2 · 1. The product 5 · 2 is exactly 10 and does not count.' },
    { in: { lenses: [1, 1, 1], limit: 2 }, out: 6, why: 'A lens with a 1 changes nothing. Every group has the product 1: three single ones, two pairs and all three.' },
    { in: { lenses: [1, 4], limit: 1 }, out: 0, why: 'No product is less than 1, not even that of the lens with a 1 alone.' },
  ],
  cases: [
    { name: 'One lens below the limit', in: { lenses: [7], limit: 8 } },
    { name: 'One lens at the limit', in: { lenses: [8], limit: 8 } },
    { name: 'A limit of 0', in: { lenses: [1, 2, 1], limit: 0 } },
    { name: 'Lenses that change nothing, limit 1', in: { lenses: [1, 1, 1, 2, 1], limit: 1 } },
    { name: 'One lens too strong for any group', in: { lenses: [2, 3, 50, 2, 3], limit: 10 } },
    { name: 'All groups count', in: { lenses: [2, 3, 1, 2, 3], limit: 1000000 } },
    { name: 'Two strongest lenses reach the limit', in: { lenses: [1000, 1000, 1, 999], limit: 1000000 } },
    { name: 'A small lens leaves, a large one stays', in: { lenses: [2, 6, 3, 1, 4], limit: 20 } },
    { name: 'Ones between the lenses', in: { lenses: [1, 1, 4, 1, 1, 4, 1], limit: 16 } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 9)) => (n > 10 ? { lenses: r.list(n, () => (r.chance(0.6) ? 1 : r.int(2, 9))), limit: 1000000 } : { lenses: r.ints(n, 1, r.pick([3, 5, 9])), limit: r.chance(0.15) ? r.int(0, 1) : r.int(2, 40) }),
  worst: (n) => ({ lenses: Array(n).fill(1), limit: 2 }),
  approaches: [{ code: { js: `
function countGroups(lenses, limit) {
  if (limit <= 1) return 0;                      //@ none
  let left = 0, product = 1, total = 0;          //@ begin
  for (let right = 0; right < lenses.length; right++) {
    product *= lenses[right];                    //@ take
    while (product >= limit) {                   //@ drop
      product /= lenses[left];                   //@ drop
      left++;                                    //@ drop
    }
    total += right - left + 1;                   //@ add
  }
  return total;                                  //@ end
}
` } }],
}
