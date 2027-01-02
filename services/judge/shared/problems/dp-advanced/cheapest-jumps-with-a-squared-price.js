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
  hidden: [
    { name: 'Two huts', in: { heights: [3, 5], fee: 4 }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'Equal distances', in: { heights: [0, 5, 10, 15, 20, 25], fee: 60 }, breaks: 'Code that stops at every hut.', catches: ['Stops at every hut'] },
    { name: 'One hut that nobody should use', in: { heights: [0, 10, 11, 20], fee: 5 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Distances that grow', in: { heights: [1, 2, 4, 8, 16, 32, 64], fee: 30 }, breaks: 'Code that never crosses out a start that is passed.', catches: ['Stops at every hut', 'Looks only at the two huts below', 'Never crosses out a start that is passed'] },
    { name: 'Distances that shrink', in: { heights: [0, 32, 48, 56, 60, 62, 63], fee: 40 }, breaks: 'Code that always takes the stage with the fewest points per metre.', catches: ['Stops at every hut', 'Always takes the stage with the fewest points per metre', 'Looks only at the two huts below'] },
    { name: 'Two groups far apart', in: { heights: [0, 1, 2, 3, 500, 501, 502, 503], fee: 100 }, breaks: 'Code that looks only at the two huts below.', catches: ['Stops at every hut', 'Looks only at the two huts below'] },
    { name: 'The highest mountain', in: { heights: [0, 1000000], fee: 1000000000 }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'Sixteen huts', in: { heights: [2, 3, 5, 9, 11, 12, 17, 20, 21, 26, 30, 31, 33, 38, 40, 47], fee: 25 }, breaks: 'Code that never crosses out a start that is passed, or that always takes the stage with the fewest points per metre.', catches: ['Stops at every hut', 'Always takes the stage with the fewest points per metre', 'Looks only at the two huts below', 'Never crosses out a start that is passed'] },
    { name: 'Starts far above the ground', in: { heights: [900, 903, 904, 908, 909, 915], fee: 12 }, breaks: 'Code that stops at every hut, or that always takes the stage with the fewest points per metre.', catches: ['Stops at every hut', 'Always takes the stage with the fewest points per metre'] },
    { name: 'Random, size 30,000', size: 30000, make: 'random', breaks: 'Ways that are right but too slow. “Try every set of stops” and “Best price for each hut” run out of time here in some languages.', catches: ['every-set-of-stops', 'best-price-for-each-hut: python', 'Stops at every hut', 'Always takes the stage with the fewest points per metre', 'Looks only at the two huts below', 'Never crosses out a start that is passed'], near: ['best-price-for-each-hut: js, java, cpp'] },
    { name: 'Hardest, size 30,000', size: 30000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try every set of stops” and “Best price for each hut” run out of time here in some languages.', catches: ['every-set-of-stops', 'best-price-for-each-hut: python', 'Stops at every hut', 'Always takes the stage with the fewest points per metre', 'Looks only at the two huts below', 'Never crosses out a start that is passed'], near: ['best-price-for-each-hut: js, java, cpp'] },
  ],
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
