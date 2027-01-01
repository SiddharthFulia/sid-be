// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['stacks-and-queues'],
  call: {
    name: 'longestLevel',
    takes: {
      heights: { type: 'int[]', label: 'Heights', min: 0, max: 9000, least: 1, upTo: 100000, most: 10 },
      d: { type: 'int', label: 'Largest spread d', min: 0, max: 9000 },
    },
    gives: 'int',
  },
  examples: [
    { in: { heights: [35, 32, 26, 27, 29, 30, 36, 28], d: 6 }, out: 5, why: 'From 32 to 30 the lowest value is 26 and the highest 32, exactly 6 apart. With the 35 before it the spread would be 9, with the 36 behind it 10.' },
    { in: { heights: [3, 5, 7, 9, 11], d: 4 }, out: 3, why: 'Each step goes up by 2 only, but the steps add up. After three values the spread is 4 already.' },
    { in: { heights: [8, 8, 2, 8], d: 0 }, out: 2, why: 'With d = 0 all values of the stretch have to be equal. The third 8 stands behind a gap.' },
  ],
  cases: [
    { name: 'One value', in: { heights: [412], d: 0 } },
    { name: 'Flat ground', in: { heights: [7, 7, 7, 7], d: 0 } },
    { name: 'Uphill all the way', in: { heights: [1, 2, 3, 4, 5, 6, 7], d: 3 } },
    { name: 'Downhill all the way', in: { heights: [90, 70, 50, 30, 10], d: 40 } },
    { name: 'A value that goes with both sides', in: { heights: [5, 20, 40, 38, 39], d: 20 } },
    { name: 'One above and one below the first', in: { heights: [10, 14, 6, 10], d: 4 } },
    { name: 'The next lowest is too low as well', in: { heights: [10, 1, 3, 2, 9, 9, 8, 9], d: 5 } },
    { name: 'The best stretch begins before the break', in: { heights: [1, 6, 7, 8, 9, 10, 2], d: 5 } },
    { name: 'The whole walk is level', in: { heights: [20, 22, 19, 21], d: 9000 } },
    { name: 'From the sea to the top', in: { heights: [0, 9000, 0, 9000], d: 8999 } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 10)) => {
    if (n <= 10) return { heights: r.ints(n, 0, r.pick([6, 12, 20])), d: r.int(0, 8) }
    let h = 4000
    return { heights: r.list(n, () => { h = Math.max(0, Math.min(9000, h + r.int(-9, 9))); return h }), d: 120 }
  },
  worst: (n) => ({ heights: Array.from({ length: n }, (_, i) => 100 + ((i * 7) % 50)), d: 50 }),
  approaches: [{ code: { js: `
function longestLevel(heights, d) {
  const falling = [], rising = [];           //@ begin
  let first = 0, second = 0;   // where the fronts of the two queues stand
  let left = 0, best = 0;
  for (let right = 0; right < heights.length; right++) {
    const h = heights[right];
    while (falling.length > first && heights[falling.at(-1)] <= h) falling.pop();   //@ put
    while (rising.length > second && heights[rising.at(-1)] >= h) rising.pop();     //@ put
    falling.push(right);                         //@ put
    rising.push(right);
    while (heights[falling[first]] - heights[rising[second]] > d) {   //@ drop
      if (falling[first] === left) first++;      //@ drop
      if (rising[second] === left) second++;     //@ drop
      left++;
    }
    best = Math.max(best, right - left + 1);     //@ best
  }
  return best;                                   //@ end
}
` } }],
}
