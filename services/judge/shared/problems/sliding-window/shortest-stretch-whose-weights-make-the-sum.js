// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['stacks-and-queues', 'dp-grids'],
  call: {
    name: 'shortestBoard',
    takes: {
      weights: { type: 'int[]', label: 'Weights on the shelf', min: 1, max: 1000, least: 1, upTo: 5000, most: 8 },
      s: { type: 'int', label: 'To be weighed: s', min: 1, max: 1000, most: 9 },
    },
    gives: 'int',
  },
  examples: [
    { in: { weights: [2, 8, 4, 4, 3, 5, 5], s: 9 }, out: 3, why: 'The stretch 4, 3, 5 is enough: 4 + 5 makes 9, and the 3 stays on the board. There is no 9, and no two neighbours make 9 together.' },
    { in: { weights: [3, 5], s: 6 }, out: -1, why: 'Two of the 3 would do, but there is only one. The sums that can be made are 3, 5 and 8.' },
    { in: { weights: [4, 1, 1, 5, 4], s: 9 }, out: 2, why: 'The first 4 and the 5 make 9 too, but they stand four places wide. The 5 and the last 4 are neighbours.' },
  ],
  hidden: [
    { name: 'One weight is enough', in: { weights: [1], s: 1 }, breaks: 'Looking for at least two weights. The 1 alone does it, on a board for one.' },
    { name: 'The same weight twice', in: { weights: [2, 7], s: 4 }, breaks: 'Filling the table upwards. Then the 2 is used for the 2 it has just made itself.', catches: ['Uses a weight twice'] },
    { name: 'Too heavy ones in between', in: { weights: [4, 1000, 4], s: 8 }, breaks: 'Adding up everything on the board. The 1,000 is carried along, but it stays off the scales.', catches: ['Puts the whole board on the scales', 'Counts the weights, not the places'] },
    { name: 'More than enough is not right', in: { weights: [6, 6, 8], s: 9 }, breaks: 'Stopping as soon as the sum is large enough. 12 is more than 9, and 9 can’t be made.', catches: ['Is content with s or more'] },
    { name: 'The same sum again, further right', in: { weights: [5, 3, 5, 4], s: 9 }, breaks: 'Keeping the first way to make 5. The second 5 stands nearer to the 4.', catches: ['Keeps the first beginning of a sum'] },
    { name: 'Two ways to make a sum', in: { weights: [4, 2, 2, 5], s: 9 }, breaks: 'Striking sums from the table when the 4 leaves. 4 can still be made from 2 and 2.', catches: ['Takes a weight out of the table'] },
    { name: 'The newest one is needed', in: { weights: [3, 1, 5, 3], s: 8 }, breaks: 'Losing the weight that came in last when the right part is turned over to the left. The 5 is needed twice.', catches: ['Loses a weight when the stacks turn'] },
    { name: 'All of them', in: { weights: [1, 1, 1, 1], s: 4 }, breaks: 'A table that ends one before s, or a board that may not be as long as the shelf.' },
    { name: 'Largest size, by chance', size: 5000, make: 'random', breaks: 'Small slips that need many weights. Most of them can be divided by 3, and 1,000 can’t, so few stretches will do.', catches: ['Puts the whole board on the scales'] },
    { name: 'Largest size, only even weights', size: 5000, make: (r, n) => ({ weights: r.ints(n, 1, 500).map((w) => 2 * w), s: 999 }), want: () => -1, breaks: 'Trying all stretches. No sum is odd, so nothing ever ends the search early.', catches: ['each-left-end', 'Is content with s or more'] },
    { name: 'Largest size, all ones', size: 5000, make: (r, n) => ({ weights: Array(n).fill(1), s: 1000 }), want: () => 1000, breaks: 'Beginning a new table at each weight, and filling 1,000 rows of it every time.', catches: ['each-left-end'] },
    { name: 'Largest size, a partner far away', size: 5000, make: (r, n) => ({ weights: range(0, n).map((i) => (i === Math.floor(n / 5) || i === Math.floor((4 * n) / 5) ? 5 : 3 * r.int(1, 12))), s: 1000 }), want: ({ weights: { length: n } }) => (3 * n) / 5 + 1, breaks: 'A table that forgets too much or too little. All weights but two can be divided by 3, and both of them are needed.', catches: ['each-left-end', 'Counts the weights, not the places'] },
  ],
  random: (r, n = r.int(1, 8)) => (n > 10 ? { weights: range(0, n).map(() => (r.int(1, 50) === 1 ? r.int(1, 1000) : 3 * r.int(1, 333))), s: 1000 } : { weights: r.ints(n, 1, r.pick([4, 8])), s: r.int(3, 9) }),
  worst: (n) => ({ weights: Array.from({ length: n }, (_, i) => 2 + 2 * ((i * 7) % 20)), s: 999 }),
  approaches: [{ code: { js: `
function shortestBoard(weights, s) {
  const n = weights.length, latest = new Array(s + 1).fill(-1);  //@ begin
  let best = n + 1;                                  //@ begin
  for (let i = 0; i < n; i++) {
    const w = weights[i];                            //@ place
    latest[0] = i;                                   //@ place
    for (let t = s; t >= w; t--) {                   //@ table
      if (latest[t - w] > latest[t]) latest[t] = latest[t - w];  //@ table
    }
    if (latest[s] >= 0 && i - latest[s] + 1 < best) {
      best = i - latest[s] + 1;                      //@ best
    }
  }
  return best <= n ? best : -1;                      //@ end
}
` } }],
}
