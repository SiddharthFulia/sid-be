// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['arrays', 'geometry'],
  call: {
    name: 'largestRectangle',
    takes: { heights: { type: 'int[]', label: 'Heights of the houses', min: 0, max: 10000, least: 0, upTo: 100000, most: 10 } },
    gives: 'int',
  },
  examples: [
    { in: { heights: [2, 5, 6, 3, 4, 1, 4] }, out: 12, why: 'Over the houses 5, 6, 3 and 4 a poster can be 3 high and 4 wide. On 5 and 6 alone it would be 5 high, but only 2 wide.' },
    { in: { heights: [1, 3, 4, 5] }, out: 9, why: 'The last three houses carry a poster of height 3. It ends where the street ends.' },
    { in: { heights: [2, 2, 2] }, out: 6, why: 'All three houses together. A house of the same height does not stop a poster.' },
  ],
  cases: [
    { name: 'No houses', in: { heights: [] } },
    { name: 'One house', in: { heights: [7] } },
    { name: 'Only empty ground', in: { heights: [0, 0, 0] } },
    { name: 'Falling all the way', in: { heights: [6, 5, 4, 3, 2, 1] } },
    { name: 'A gap in the middle', in: { heights: [4, 4, 0, 4, 4, 4] } },
    { name: 'Low but wide', in: { heights: [2, 9, 2, 2, 2, 2, 2] } },
    { name: 'High but narrow', in: { heights: [1, 1, 30, 1, 1] } },
    { name: 'A valley', in: { heights: [6, 3, 1, 3, 6] } },
    { name: 'Equal heights with higher ones between', in: { heights: [3, 5, 3, 6, 3, 2] } },
    { name: 'The highest possible', in: { heights: [10000, 10000, 0, 9999] } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(0, 10)) => ({ heights: r.ints(n, 0, n > 10 ? 10000 : r.pick([3, 6, 12])) }),
  worst: (n) => ({ heights: Array.from({ length: n }, (_, i) => Math.floor((i * 10000) / n)) }),
  approaches: [{ code: { js: `
function largestRectangle(heights) {
  const rising = [];                             //@ begin
  let best = 0;                                  //@ begin
  for (let i = 0; i <= heights.length; i++) {
    const h = i < heights.length ? heights[i] : 0;   //@ finish
    while (rising.length && heights[rising.at(-1)] > h) {   //@ close
      const height = heights[rising.pop()];      //@ close
      const left = rising.length ? rising.at(-1) + 1 : 0;   //@ close
      best = Math.max(best, height * (i - left));   //@ close
    }
    rising.push(i);                              //@ open
  }
  return best;                                   //@ end
}
` } }],
}
