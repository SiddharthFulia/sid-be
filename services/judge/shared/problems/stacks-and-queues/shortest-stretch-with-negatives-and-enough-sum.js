// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['arrays', 'sliding-window'],
  call: {
    name: 'shortestClimb',
    takes: {
      metres: { type: 'int[]', label: 'Rise on each kilometre', least: 1, upTo: 100000, most: 9, min: -1000, max: 1000 },
      k: { type: 'int', label: 'Metres wanted k', min: 1, max: 100000000 },
    },
    gives: 'int',
  },
  examples: [
    { in: { metres: [4, -3, 5, -2, 5, -4, 3, 5], k: 7 }, out: 2, why: 'The last two kilometres rise by 3 + 5 = 8. No single kilometre rises by 7.' },
    { in: { metres: [6, -5, 6], k: 7 }, out: 3, why: '6 − 5 + 6 = 7. The whole road is needed, although it goes down in the middle.' },
    { in: { metres: [2, 9, -1], k: 9 }, out: 1, why: 'The second kilometre is enough by itself.' },
    { in: { metres: [3, -1, 3, -4], k: 6 }, out: 0, why: 'The most you can gain is 3 − 1 + 3 = 5.' },
  ],
  cases: [
    { name: 'One kilometre, exactly enough', in: { metres: [5], k: 5 } },
    { name: 'Only downhill', in: { metres: [-2, -1, -3], k: 1 } },
    { name: 'A deep valley first', in: { metres: [-9, 4, 3, 2], k: 8 } },
    { name: 'A valley behind a hill', in: { metres: [2, -1, 1, 3], k: 4 } },
    { name: 'The last kilometre decides', in: { metres: [1, 1, 1, 1, 8], k: 8 } },
    { name: 'Level road in between', in: { metres: [3, 0, 0, 3], k: 6 } },
    { name: 'Two valleys of the same depth', in: { metres: [2, -2, 2, -2, 2, 2], k: 4 } },
    { name: 'As steep as possible', in: { metres: [1000, -1000, 1000, 1000], k: 2000 } },
    { name: 'The queue runs empty on the way', in: { metres: [3, 2, -4, -1, -2, 5, -1], k: 5 } },
    { name: 'k out of reach', in: { metres: [7, -1, 7], k: 100000000 } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 9)) => (n < 10 ? { metres: r.ints(n, -5, 6), k: r.int(1, 10) } : { metres: r.ints(n, -1000, 1000), k: r.int(1, 400) * Math.floor(Math.sqrt(n)) }),
  worst: (n) => ({ metres: Array(n).fill(1), k: n }),
  approaches: [{ code: { js: `
function shortestClimb(metres, k) {
  const n = metres.length, heights = [0], starts = [];
  for (let i = 0; i < n; i++) {
    heights.push(heights[i] + metres[i]);          //@ begin
  }
  let front = 0, best = n + 1;
  for (let end = 0; end <= n; end++) {
    const height = heights[end];
    while (front < starts.length && height - heights[starts[front]] >= k) {
      best = Math.min(best, end - starts[front]);  //@ reached
      front++;                                     //@ reached
    }
    while (starts.length > front && heights[starts.at(-1)] >= height) {
      starts.pop();                                //@ hill
    }
    starts.push(end);                              //@ wait
  }
  return best > n ? 0 : best;                      //@ end
}
` } }],
}
