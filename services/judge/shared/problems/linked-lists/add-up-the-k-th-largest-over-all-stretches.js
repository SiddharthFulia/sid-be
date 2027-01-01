// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const some = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`
const nearly = (r, n, size) => range(0, Math.ceil(n / size)).flatMap((g) => r.shuffle(range(g * size + 1, Math.min(n, (g + 1) * size) + 1)))
const squares = ({ heights, k }) => { let sum = 0; for (let m = 1; m <= heights.length - k + 1; m++) sum += m * m; return sum }
export default {
  level: 'very hard',
  sections: ['arrays'],
  call: {
    name: 'sumOfKthTallest',
    takes: {
      heights: { type: 'int[]', label: 'Heights from left to right', min: 1, max: 100000, least: 1, upTo: 100000, most: 8 },
      k: { type: 'int', label: 'Which one from the top', min: 1, max: 50 },
    },
    gives: 'long',
    valid: ({ heights }) => (new Set(heights).size < heights.length || heights.some((h) => h > heights.length) ? `The heights have to be the numbers 1 to ${heights.length}, each of them once.` : undefined),
  },
  examples: [
    { in: { heights: [4, 2, 7, 1, 5, 6, 3], k: 2 }, out: 90, why: '21 stretches have at least two trees. In the shortest ones the 2nd tallest is the smaller one: 2, 2, 1, 1, 5 and 3. In the whole row it is the 6.' },
    { in: { heights: [2, 4, 1, 3], k: 1 }, out: 33, why: 'With k = 1 it is the tallest tree of each stretch. The 4 is that in 6 stretches, the 3 in two, and the 2 and the 1 only when they stand alone.' },
    { in: { heights: [3, 1, 2], k: 5 }, out: 0, why: 'No stretch has five trees.' },
  ],
  hidden: [
    { name: 'A single tree', in: { heights: [1], k: 1 }, breaks: 'Expecting a neighbour. The only stretch is the tree itself.' },
    { name: 'One tree too few', in: { heights: [2, 5, 1, 3, 4], k: 6 }, breaks: 'Counting stretches that are too short. The answer is 0.' },
    { name: 'Only the whole row is long enough', in: { heights: [5, 3, 6, 2, 4, 1], k: 6 }, breaks: 'Running over the edge. Just one stretch has six trees, and its smallest one is the 1.', catches: ['Leaves out stretches up to the edge'] },
    { name: 'The tallest of each stretch', in: { heights: [3, 6, 2, 1, 5, 4], k: 1 }, breaks: 'A walk that takes at least one step. With k = 1 no taller tree may be in the stretch at all.', catches: ['Takes the tallest out first', 'Goes one tree too far', 'Never takes a tree out'] },
    { name: 'Lower and lower', in: { heights: [6, 5, 4, 3, 2, 1], k: 3 }, breaks: 'Counting only to the right. All taller trees stand on the left.', catches: ['Takes the tallest out first', 'Leaves out stretches up to the edge'] },
    { name: 'Tall trees at both ends', in: { heights: [7, 2, 4, 1, 3, 5, 6], k: 2 }, breaks: 'Forgetting one side. The taller tree can stand on the left or on the right, and both have to be counted.', catches: ['Never takes a tree out', 'Goes one tree too far'] },
    { name: 'Two and a half thousand by chance', size: 2500, make: (r, n) => ({ heights: r.shuffle(range(1, n + 1)), k: Math.min(7, n) }), breaks: 'A sum in 32 bits. It is above 6 billion here.', catches: ['Adds up in 32 bits', 'Leaves out stretches up to the edge', 'Never takes a tree out'] },
    { name: 'Largest size, higher and higher', size: 100000, make: 'worst', want: squares, breaks: 'Walking over all smaller trees. To the left there is never a taller one, so each walk goes to the very edge.', catches: ['each-stretch', 'walk-from-each-tree', 'Adds up in 32 bits'] },
    { name: 'Largest size, lower and lower', size: 100000, make: (r, n) => ({ heights: range(0, n).map((i) => n - i), k: 1 }), want: squares, breaks: 'The same walk to the other side, and a sum of more than 300,000 billion.', catches: ['each-stretch', 'walk-from-each-tree', 'Adds up in 32 bits'] },
    { name: 'Largest size, mixed in small groups', size: 100000, make: (r, n) => ({ heights: nearly(r, n, 120), k: 50 }), breaks: 'Code that fits only a row in order. Here up to 50 taller trees stand on both sides.', catches: ['each-stretch', 'walk-from-each-tree', 'Goes one tree too far'] },
    { name: 'Largest size, the tallest in front', size: 100000, make: (r, n) => { const t = Math.min(40, n >> 1); return { heights: [...r.shuffle(range(n - t + 1, n + 1)), ...nearly(r, n - t, 7)], k: 50 } }, breaks: 'Stopping a walk when it gets long. For most trees the next taller one on the left is thousands of places away, and it counts.', catches: ['each-stretch', 'walk-from-each-tree', 'Takes the tallest out first'] },
  ],
  random(r, n = r.int(3, 8)) {
    return { heights: r.shuffle(range(1, n + 1)), k: r.int(1, Math.min(n, 4)) }
  },
  worst: (n) => ({ heights: range(1, n + 1), k: Math.max(1, Math.min(50, Math.floor(n / 40))) }),
  approaches: [{ code: { js: `
function sumOfKthTallest(heights, k) {
  const n = heights.length;
  const place = new Int32Array(n + 1);             //@ begin
  const before = new Int32Array(n + 2);            //@ begin
  const after = new Int32Array(n + 2);             //@ begin
  heights.forEach((height, i) => { place[height] = i + 1; });   //@ begin
  for (let i = 0; i <= n + 1; i++) {
    before[i] = i - 1;                             //@ begin
    after[i] = i + 1;                              //@ begin
  }
  let total = 0;                                   //@ begin

  for (let height = 1; height <= n; height++) {
    const middle = place[height];                  //@ stand
    let a = middle, b = middle, room = k - 1;      //@ stand
    while (room > 0 && before[a] > 0) {
      a = before[a];                               //@ left
      room--;                                      //@ left
    }
    while (room > 0 && b <= n) {
      b = after[b];                                //@ right
      room--;                                      //@ right
    }
    while (b <= n) {
      total += height * (a - before[a]) * (after[b] - b);   //@ add
      if (a === middle) break;
      a = after[a];                                //@ shift
      b = after[b];                                //@ shift
    }
    after[before[middle]] = after[middle];         //@ out
    before[after[middle]] = before[middle];        //@ out
  }
  return total;                                    //@ done
}
` } }],
}
