// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['dp-sequences', 'stacks-and-queues'],
  call: {
    name: 'fewestStages',
    takes: {
      heights: { type: 'int[]', label: 'Height of each part', min: 1, max: 1000000, least: 1, upTo: 100000, most: 10 },
      spread: { type: 'int', label: 'Largest difference in a stage', min: 0, max: 1000000 },
      least: { type: 'int', label: 'Fewest parts in a stage', min: 1, max: 100000, most: 10 },
    },
    gives: 'int',
  },
  examples: [
    { in: { heights: [5, 7, 4, 6, 9, 8, 7, 5, 8], spread: 3, least: 3 }, out: 3, why: 'The stages 5, 7, 4 and 6, 9, 8 and 7, 5, 8 are all even enough. With 5, 7, 4, 6 on the first day and 9, 8, 7 on the second, only two parts would be left.' },
    { in: { heights: [4, 4, 9, 4, 4], spread: 4, least: 2 }, out: -1, why: 'The 9 fits to neither neighbour, and a stage of one part is too short.' },
    { in: { heights: [2, 2, 3, 3, 8], spread: 1, least: 1 }, out: 2, why: 'Here a single part may be a stage: 2, 2, 3, 3 and 8.' },
  ],
  hidden: [
    { name: 'One part', in: { heights: [7], spread: 0, least: 1 }, breaks: 'A table that begins with the first part. It has to begin in front of it, with 0 stages for nothing.' },
    { name: 'Shorter than one stage', in: { heights: [4, 4], spread: 3, least: 3 }, breaks: 'Counting what is left over as a stage. Both parts fit together, but three are needed.', catches: ['Lets the last stage be too short'] },
    { name: 'The longest first stage is a trap', in: { heights: [5, 5, 5, 7, 9], spread: 2, least: 2 }, breaks: 'Walking as far as possible on the first day. 5, 5, 5, 7 leaves a single 9, but 5, 5, 5 and 7, 9 works.', catches: ['Walks as far as possible each day'] },
    { name: 'A camp that no way leads to', in: { heights: [1, 1, 8, 1, 1], spread: 1, least: 2 }, breaks: 'Going on from a camp that can’t be reached. Behind the 8 nothing may begin.', catches: ['Goes on from camps nobody can reach'] },
    { name: 'Higher step by step', in: { heights: [1, 2, 3, 4, 5, 6], spread: 1, least: 2 }, breaks: 'Comparing neighbours only. Each step is small, but the whole way climbs from 1 to 6.', catches: ['Compares neighbours only'] },
    { name: 'A high beginning', in: { heights: [9, 1, 2, 1, 2], spread: 1, least: 1 }, breaks: 'Dragging the 9 along. Once the stage begins behind it, it must not count any more.', catches: ['Drags the highest part along'] },
    { name: 'Exactly as much as allowed', in: { heights: [1, 4, 1, 4], spread: 3, least: 4 }, breaks: 'Asking for less than the spread. A difference of exactly 3 is still allowed, and so are exactly four parts.' },
    { name: 'The best camp is too far back', in: { heights: [1, 5, 5, 5], spread: 2, least: 1 }, breaks: 'Keeping the camp with the smallest number although the stage would reach over the climb from 1 to 5.', catches: ['Begins a stage too far back'] },
    { name: 'One part too many', in: { heights: [6, 6, 6, 1], spread: 2, least: 2 }, breaks: 'Returning the stages planned so far. The low part at the end is left over, and that is not allowed.', catches: ['Lets the last stage be too short'] },
    { name: 'Largest size, up and down by chance', size: 100000, make: 'random', breaks: 'Small slips in the queues. Stages are about 17 parts long here, and there are many equally good camps.', catches: ['Begins a stage too far back', 'Drags the highest part along'] },
    { name: 'Largest size, the trap 20,000 times', size: 100000, make: (r, n) => ({ heights: range(0, n).map((i) => [5, 5, 5, 7, 9][i % 5]), spread: 2, least: 2 }), want: ({ heights }) => (heights.length / 5) * 2, breaks: 'Walking as far as possible and mending only the last camp. Here every second day has to end early.', catches: ['Walks as far as possible each day'] },
    { name: 'Largest size, all equal', size: 100000, make: (r, n) => ({ heights: Array(n).fill(1000000), spread: 0, least: 1 }), want: () => 1, breaks: 'Going back over the whole way for each of its 100,000 camps.', catches: ['every-last-stage'] },
    { name: 'Largest size, two long climbs', size: 100000, make: (r, n) => ({ heights: range(1, n + 1), spread: (n >> 1) - 1, least: n >> 2 }), want: () => 2, breaks: 'Going back as far as the spread allows. For half of the camps that is 50,000 parts.', catches: ['every-last-stage', 'Compares neighbours only'] },
    { name: 'Largest size, one bad part at the end', size: 100000, make: (r, n) => ({ heights: [...r.ints(n - 1, 1, 1000), 5000], spread: 1000, least: 2 }), want: () => -1, breaks: 'An answer read from the last camp that could be reached. The last part can’t be in any stage.', catches: ['Lets the last stage be too short', 'every-last-stage'] },
    { name: 'Largest size, one stage or none', size: 100000, make: (r, n) => ({ heights: r.ints(n, 1, 1000000), spread: 1000000, least: n }), want: () => 1, breaks: 'A least length that is off by one. All 100,000 parts are needed for the only stage.', catches: ['every-last-stage'] },
  ],
  random(r, n = r.int(1, 10)) {
    if (n <= 10) return { heights: r.ints(n, 1, r.pick([3, 6, 9])), spread: r.int(0, 4), least: r.pick([1, 1, 2, 2, 3]) }
    const heights = [500]
    while (heights.length < n) heights.push(Math.min(1000, Math.max(1, heights.at(-1) + r.int(-7, 7))))
    return { heights, spread: 20, least: 3 }
  },
  worst: (n) => ({ heights: Array.from({ length: n }, (_, i) => 1 + ((i * 7919) % 1000)), spread: 1000, least: 1 }),
  approaches: [{ code: { js: `
function fewestStages(heights, spread, least) {
  const n = heights.length, best = new Array(n + 1).fill(-1);  //@ begin
  const lows = [], highs = [], starts = [];                  //@ begin
  let a = 0, b = 0, c = 0, left = 0;  // a, b, c: fronts of the queues
  best[0] = 0;                                               //@ begin
  for (let end = 1; end <= n; end++) {
    const x = heights[end - 1];                              //@ enter
    while (lows.length > a && heights[lows[lows.length - 1]] >= x) lows.pop();   //@ enter
    while (highs.length > b && heights[highs[highs.length - 1]] <= x) highs.pop();  //@ enter
    lows.push(end - 1);                                      //@ enter
    highs.push(end - 1);                                     //@ enter
    while (heights[highs[b]] - heights[lows[a]] > spread) {
      left++;                                                //@ shrink
      if (lows[a] < left) a++;                               //@ shrink
      if (highs[b] < left) b++;                              //@ shrink
    }
    const start = end - least;
    if (start >= 0 && best[start] >= 0) {
      while (starts.length > c && best[starts[starts.length - 1]] >= best[start]) {  //@ allow
        starts.pop();
      }
      starts.push(start);                                    //@ allow
    }
    while (c < starts.length && starts[c] < left) c++;       //@ drop
    if (c < starts.length) best[end] = best[starts[c]] + 1;  //@ best
  }
  return best[n];                                            //@ end
}
` } }],
}
