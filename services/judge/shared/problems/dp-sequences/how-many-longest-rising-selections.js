// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'countLongest',
    takes: { towers: { type: 'int[]', label: 'Heights of the towers', min: 0, max: 1000000, least: 1, upTo: 5000, most: 7 } },
    gives: 'int',
  },
  examples: [
    { in: { towers: [3, 1, 4, 2, 6, 5, 1] }, out: 6, why: 'The greatest length is 3. First 3, 4 or 1, 4 or 1, 2, and then either 6 or 5.' },
    { in: { towers: [5, 4, 2] }, out: 3, why: 'No tower is taller than an earlier one, so a strip has one photo. There are three to choose from.' },
    { in: { towers: [2, 2, 7, 7] }, out: 4, why: 'The heights are always 2, 7. But each of the two can be taken from two photos, and 2 · 2 = 4.' },
  ],
  cases: [
    { name: 'One photo', in: { towers: [9] } },
    { name: 'All equally tall', in: { towers: [4, 4, 4, 4] } },
    { name: 'Taller each time', in: { towers: [1, 3, 5, 7, 9] } },
    { name: 'The last tower ends no longest strip', in: { towers: [2, 5, 6, 1] } },
    { name: 'A long strip and many short ones', in: { towers: [8, 7, 1, 2, 3, 6] } },
    { name: 'Two ends with the same length', in: { towers: [1, 5, 3, 4, 7, 6] } },
    { name: 'A shorter way to the same tower', in: { towers: [5, 1, 2, 6] } },
    { name: 'Equal towers in the middle', in: { towers: [1, 3, 3, 3, 8] } },
    { name: 'The same height, alone and second', in: { towers: [2, 1, 2] } },
    { name: 'Ten pairs, 1,024 strips', in: { towers: range(0, 10).flatMap((k) => [2 * k + 1, 2 * k]) } },
    { name: 'Lowest and highest, twice the highest', in: { towers: [0, 1000000, 1000000] } },
  ],
  large: [500, 5000],
  random(r, n = null) {
    if (!n) return { towers: r.ints(r.int(1, 7), 0, r.pick([3, 6, 9])) }
    return { towers: range(0, n).map((i) => Math.min(1000000, i * 10 + r.int(0, 300))) }
  },
  worst: (n) => ({ towers: range(0, n).map((i) => (i ^ 1) * 3) }),
  approaches: [{ code: { js: `
function countLongest(towers) {
  const M = 1000000007, heights = [], sums = [];     //@ begin
  for (const x of towers) {
    let low = 0, high = heights.length;              //@ row
    while (low < high) {                             //@ row
      const mid = (low + high) >> 1;                 //@ row
      if (heights[mid].at(-1) >= x) high = mid;      //@ row
      else low = mid + 1;                            //@ row
    }
    const row = low;
    let count = 1;
    if (row > 0) {
      const above = heights[row - 1], sum = sums[row - 1];
      let a = 0, b = above.length;                   //@ shorter
      while (a < b) {                                //@ shorter
        const mid = (a + b) >> 1;                    //@ shorter
        if (above[mid] < x) b = mid;                 //@ shorter
        else a = mid + 1;                            //@ shorter
      }
      count = (sum[above.length] - sum[a] + M) % M;  //@ add
    }
    if (row === heights.length) {                    //@ write
      heights.push([]);                              //@ open
      sums.push([0]);                                //@ open
    }
    heights[row].push(x);                            //@ write
    sums[row].push((sums[row].at(-1) + count) % M);  //@ write
  }
  return sums.at(-1).at(-1);                         //@ end
}
` } }],
}
