// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['arrays', 'geometry'],
  call: {
    name: 'mostWater',
    takes: { heights: { type: 'int[]', label: 'Heights', min: 0, max: 10000, least: 2, upTo: 100000, most: 9 } },
    gives: 'int',
  },
  examples: [
    { in: { heights: [3, 7, 2, 8, 5, 6, 1] }, out: 24, why: 'The walls of height 7 and 6 are 4 metres apart, and 4 · 6 = 24. The two highest ones, 7 and 8, stand too close: 2 · 7 = 14.' },
    { in: { heights: [2, 9, 9, 2] }, out: 9, why: 'The low walls at the ends are 3 metres apart and hold 6. The high ones hold 9 over a single metre.' },
    { in: { heights: [6, 0, 4] }, out: 8, why: 'Two metres wide and 4 high. The wall of height 0 between them would hold nothing with anyone.' },
  ],
  cases: [
    { name: 'Two walls', in: { heights: [4, 9] } },
    { name: 'All of the same height', in: { heights: [5, 5, 5, 5, 5] } },
    { name: 'No height at all', in: { heights: [0, 0, 0] } },
    { name: 'Rising like stairs', in: { heights: [1, 2, 3, 4, 5, 6] } },
    { name: 'The best pair stands inside', in: { heights: [1, 1, 40, 38, 2, 1] } },
    { name: 'Equal ends, higher inside', in: { heights: [3, 8, 2, 7, 3] } },
    { name: 'Largest heights', in: { heights: [10000, 0, 9999, 10000] } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(2, 9)) => ({ heights: r.ints(n, 0, n > 9 ? 10000 : r.pick([4, 12, 30])) }),
  worst: (n) => ({ heights: Array.from({ length: n }, (_, i) => 1 + ((i * 37) % 9973)) }),
  approaches: [{ code: { js: `
function mostWater(heights) {
  let left = 0, right = heights.length - 1, best = 0;     //@ start
  while (left < right) {
    const low = Math.min(heights[left], heights[right]);  //@ measure
    best = Math.max(best, (right - left) * low);          //@ measure
    if (heights[left] <= heights[right]) left++;          //@ left
    else right--;                                         //@ right
  }
  return best;                                            //@ end
}
` } }],
}
