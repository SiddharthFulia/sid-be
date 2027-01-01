// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['hashing'],
  call: {
    name: 'byPopularity',
    takes: { nums: { type: 'int[]', label: 'Numbers', min: -1000000, max: 1000000, least: 0, upTo: 100000, most: 10 } },
    gives: 'int[]',
  },
  examples: [
    { in: { nums: [4, 7, 4, 9, 2, 7, 4, 2, 5] }, out: [4, 4, 4, 2, 2, 7, 7, 5, 9], why: '4 occurs three times. 2 and 7 occur twice each, so the smaller 2 goes first. 5 and 9 are there once.' },
    { in: { nums: [10, 9, 10, 9, 11] }, out: [9, 9, 10, 10, 11], why: '9 and 10 are equally frequent, and 9 is the smaller number. 11 comes last, because it occurs only once.' },
    { in: { nums: [3, -6, 3, 3] }, out: [3, 3, 3, -6], why: 'How often a value occurs counts first. That -6 is smaller does not help it.' },
  ],
  cases: [
    { name: 'Nothing sold', in: { nums: [] } },
    { name: 'One scoop', in: { nums: [8] } },
    { name: 'Only one flavour', in: { nums: [6, 6, 6, 6] } },
    { name: 'Each value once, falling', in: { nums: [30, 20, 10, 3, 2, 1] } },
    { name: 'The rarest value is the smallest', in: { nums: [5, 1, 5, 8, 8, 5] } },
    { name: 'All equally often, taking turns', in: { nums: [7, 2, 7, 2, 7, 2] } },
    { name: 'Numbers of one, two and three digits', in: { nums: [100, 9, 10, 100, 10, 9] } },
    { name: 'Smallest and largest numbers', in: { nums: [1000000, -1000000, 0, -1000000, 1000000] } },
  ],
  large: [1000, 100000],
  random(r, n) {
    if (n === undefined) { const top = r.pick([3, 5, 12]); return { nums: r.ints(r.int(0, 10), r.chance(0.7) ? 0 : -top, top) } }
    const top = Math.max(3, Math.round(n / 4))
    return { nums: r.ints(n, -top, top) }
  },
  worst: (n) => ({ nums: Array.from({ length: n }, (_, i) => (i * 7919) % 1000003 - 500000) }),
  approaches: [{ code: { js: `
function byPopularity(nums) {
  const counts = new Map();
  for (const x of nums) counts.set(x, (counts.get(x) ?? 0) + 1);   //@ count
  const order = [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0]);   //@ sort
  const result = [];
  for (const [x, count] of order) {              //@ write
    for (let i = 0; i < count; i++) result.push(x);   //@ write
  }
  return result;                                 //@ end
}
` } }],
}
