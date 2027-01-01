// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['dp-sequences', 'geometry'],
  call: {
    name: 'cheapestClimb',
    takes: {
      heights: { type: 'int[]', label: 'Heights of the huts, rising', min: 0, max: 1000000, least: 1, upTo: 30000, most: 7 },
      fee: { type: 'int', label: 'Fee for each stage', min: 0, max: 1000000000 },
    },
    gives: 'long',
    valid: ({ heights }) => (heights.every((h, i) => !i || h > heights[i - 1]) ? null : 'The heights have to rise from hut to hut.'),
  },
  examples: [
    { in: { heights: [0, 1, 4, 5, 10, 14], fee: 20 }, out: 126, why: 'Go to 5, then to 10, then to 14: 25 + 20, 25 + 20 and 16 + 20 points.' },
    { in: { heights: [2, 3, 7, 9], fee: 0 }, out: 21, why: 'Without a fee every stop helps: 1 + 16 + 4.' },
    { in: { heights: [1, 3, 4, 6], fee: 50 }, out: 75, why: 'The fee is so high that one stage is best: 5 · 5 + 50.' },
    { in: { heights: [8], fee: 7 }, out: 0, why: 'You are at the last hut already.' },
  ],
  cases: [
    { name: 'Two huts', in: { heights: [3, 5], fee: 4 } },
    { name: 'Equal distances', in: { heights: [0, 5, 10, 15, 20, 25], fee: 60 } },
    { name: 'One hut that nobody should use', in: { heights: [0, 10, 11, 20], fee: 5 } },
    { name: 'Distances that grow', in: { heights: [1, 2, 4, 8, 16, 32, 64], fee: 30 } },
    { name: 'Distances that shrink', in: { heights: [0, 32, 48, 56, 60, 62, 63], fee: 40 } },
    { name: 'Two groups far apart', in: { heights: [0, 1, 2, 3, 500, 501, 502, 503], fee: 100 } },
    { name: 'The highest mountain', in: { heights: [0, 1000000], fee: 1000000000 } },
    { name: 'Sixteen huts', in: { heights: [2, 3, 5, 9, 11, 12, 17, 20, 21, 26, 30, 31, 33, 38, 40, 47], fee: 25 } },
    { name: 'Starts far above the ground', in: { heights: [900, 903, 904, 908, 909, 915], fee: 12 } },
  ],
  large: [20, 30000],
  random: (r, n) => {
    const size = n ?? r.int(2, 7), gap = n ? Math.floor(1000000 / n) : r.pick([4, 9]), heights = [r.int(0, 5)]
    while (heights.length < size) heights.push(heights.at(-1) + r.int(1, gap))
    return { heights, fee: n ? r.int(1000, 1000000) : r.int(0, 60) }
  },
  worst: (n) => ({ heights: range(0, n).map((i) => 3 * i + (i * i) % 3), fee: n * 40 }),
  approaches: [{ code: { js: `
function cheapestClimb(heights, fee) {
  const best = Array(heights.length).fill(0), since = Array(heights.length).fill(0);
  const starts = [0];                            //@ start
  let first = 0;

  function takesOver(low, high) {
    const more = best[high] + heights[high] ** 2 - best[low] - heights[low] ** 2;
    return Math.ceil(more / (2 * (heights[high] - heights[low])));
  }

  for (let i = 1; i < heights.length; i++) {
    while (first + 1 < starts.length && since[starts[first + 1]] <= heights[i]) {
      first++;                                   //@ move
    }
    const j = starts[first];
    best[i] = best[j] + (heights[i] - heights[j]) ** 2 + fee;   //@ arrive
    while (starts.length > first) {
      since[i] = takesOver(starts.at(-1), i);    //@ since
      if (since[i] > since[starts.at(-1)]) break;
      starts.pop();                              //@ drop
    }
    starts.push(i);                              //@ add
  }
  return best.at(-1);                            //@ end
}
` } }],
}
