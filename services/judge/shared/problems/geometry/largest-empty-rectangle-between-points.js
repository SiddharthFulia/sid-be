// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = ([x, y]) => `(${x}, ${y})`
export default {
  level: 'very hard',
  sections: ['two-pointers', 'linked-lists'],
  call: {
    name: 'largestPiece',
    takes: {
      width: { type: 'int', label: 'Width of the pane', min: 1, max: 1000000 },
      height: { type: 'int', label: 'Height of the pane', min: 1, max: 1000000 },
      bubbles: { type: 'int[][]', label: 'Places of the bubbles', min: 0, max: 1000000, least: 0, upTo: 2000, wide: 2, most: 6 },
    },
    gives: 'long',
    valid({ width, height, bubbles }) {
      if (bubbles.some((p) => p.length !== 2)) return 'Every bubble needs exactly two numbers, x and y.'
      if (bubbles.some(([x, y]) => x > width || y > height)) return 'Every bubble has to be in the pane.'
    },
  },
  examples: [
    { in: { width: 14, height: 10, bubbles: [[8, 8], [11, 5], [2, 6], [5, 2]] }, out: 54, why: 'The piece from (2, 2) to (11, 8) is 9 wide and 6 high. Each of its four sides touches a bubble.' },
    { in: { width: 9, height: 7, bubbles: [[2, 5], [7, 5], [4, 6]] }, out: 45, why: 'Below the height 5 there is no bubble. This strip is as wide as the pane: 9 · 5 = 45.' },
    { in: { width: 6, height: 4, bubbles: [[0, 2], [6, 4]] }, out: 24, why: 'Both bubbles are on the edge of the pane. So the whole pane can be used.' },
  ],
  hidden: [
    { name: 'No bubble at all', in: { width: 1, height: 1, bubbles: [] }, breaks: 'A start at the first bubble. There is none, and the whole pane is the answer.', catches: ['Only spans pieces between two bubbles'] },
    { name: 'A single bubble', in: { width: 11, height: 7, bubbles: [[4, 3]] }, breaks: 'Forgetting the edges of the pane. The piece on the right of the bubble reaches the edge on three sides.', catches: ['Only spans pieces between two bubbles'] },
    { name: 'A column of bubbles', in: { width: 13, height: 10, bubbles: [[5, 2], [5, 8], [5, 5], [5, 10], [5, 0]] }, breaks: 'Bubbles right above and below on the same cut. They are on the edge of the piece and do not make it lower.', catches: ['Only spans pieces between two bubbles'] },
    { name: 'A row of bubbles', in: { width: 14, height: 9, bubbles: [[3, 6], [12, 6], [7, 6], [5, 6], [10, 6]] }, breaks: 'Going on behind a bubble of the same height. It is neither above nor below, and the piece has to end there.', catches: ['Goes on behind a bubble at the same height', 'Forgets strips from side to side'] },
    { name: 'Best against the left edge', in: { width: 10, height: 9, bubbles: [[7, 4], [9, 2], [8, 7], [3, 8]] }, breaks: 'Only going to the right from each bubble. The best piece begins at the left edge of the pane, where no bubble is.', catches: ['Never begins at the left edge'] },
    { name: 'Everything on the edge', in: { width: 8, height: 5, bubbles: [[0, 0], [8, 3], [3, 5], [5, 0], [0, 4], [8, 5]] }, breaks: 'Treating a bubble on the edge as one inside. None of these six takes anything away.', catches: ['Only takes whole strips'] },
    { name: 'Two in one place', in: { width: 12, height: 9, bubbles: [[6, 4], [2, 7], [6, 4], [10, 7], [2, 7]] }, breaks: 'Taking one of two equal bubbles out of the list and forgetting the other. Nothing may be gained before both are gone.' },
    { name: 'A very large pane', in: { width: 1000000, height: 1000000, bubbles: [[1000000, 0], [0, 1000000], [500000, 999999]] }, breaks: 'Areas in 32 bits. This one has 999,999,000,000.', catches: ['Multiplies in 32 bits'] },
    { name: 'Sixty bubbles', size: 60, make: (r, n) => ({ width: 1000000, height: 900000, bubbles: r.list(n, () => [r.int(0, 1000000), r.int(0, 900000)]) }), breaks: 'Every rule of thumb. The best piece has a bubble on each side, and none of them is special.', catches: ['Only takes whole strips', 'Only measures when the walk is over', 'Multiplies in 32 bits'] },
    { name: 'Three hundred in rows and columns', size: 300, make: (r, n) => ({ width: 200, height: 150, bubbles: r.shuffle(range(0, 340).map((i) => [10 * (i % 20) + 5, 9 * Math.floor(i / 20) + 3])).slice(0, n) }), breaks: 'Equal x and equal y together. Forty of the places are empty, and the best piece joins some of them.', catches: ['Goes on behind a bubble at the same height', 'Forgets strips from side to side'] },
    { name: 'Largest size, by chance', size: 2000, make: 'random', breaks: 'Looking at all bubbles for every pair of sides. That is 4 billion looks.', catches: ['every-two-sides', 'Only takes whole strips'] },
    { name: 'Largest size, a long staircase', size: 2000, make: (r, n) => ({ width: 1000000, height: 1000000, bubbles: r.shuffle(range(1, n + 1).map((k) => [499 * k, 499 * k])) }), want: () => { let best = 0; const at = (k) => (k > 2000 ? 1000000 : 499 * k); for (let a = 1; a <= 2001; a++) best = Math.max(best, at(a) * (1000000 - at(a - 1))); return best }, breaks: 'Giving up when a piece gets small. There are thousands of pieces that cannot be pushed out further, and the best one lies in a corner of the pane.', catches: ['every-two-sides'] },
    { name: 'Largest size, a funnel', size: 2000, make: (r, n) => ({ width: 1000000, height: 1000000, bubbles: r.shuffle(range(0, n).map((i) => [400 * i + 100000, i % 2 ? 500000 + 200 * (n - i) : 500000 - 200 * (n - i)])) }), breaks: 'Stopping as soon as a piece seems closed. From each bubble it gets a bit narrower 2,000 times and never closes.', catches: ['every-two-sides'] },
    { name: 'Largest size, in rows and columns', size: 2000, make: (r, n) => ({ width: 510, height: 410, bubbles: r.shuffle(range(0, n).map((i) => [10 * (i % 50) + 10, 10 * Math.floor(i / 50) + 10])) }), want: () => 5100, breaks: 'Bubbles with the same x or y, 40 in each column and 50 in each row. What is left are strips between two rows, 510 long and 10 high.', catches: ['Forgets strips from side to side'] },
  ],
  random(r, n) {
    if (n) return { width: 1000000, height: 800000, bubbles: r.list(n, () => [r.int(0, 1000000), r.int(0, 800000)]) }
    const width = r.int(6, 13), height = r.int(5, 9)
    return { width, height, bubbles: r.list(r.int(2, 6), () => [r.int(0, width), r.int(0, height)]) }
  },
  worst: (n) => ({ width: 1000000, height: 1000000, bubbles: range(0, n).map((i) => [Math.floor((i * 900000) / n) + 1, i % 2 ? 1000000 - Math.floor((i * 400000) / n) : Math.floor((i * 400000) / n)]) }),
  approaches: [{ code: { js: `
function largestPiece(width, height, bubbles) {
  const n = bubbles.length, byHeight = [...bubbles].sort((a, b) => a[1] - b[1]);
  const xs = [0, ...byHeight.map((p) => p[0]), 0];           //@ begin
  const ys = [0, ...byHeight.map((p) => p[1]), height];      // 0 and n + 1 are the edges
  const across = byHeight.map((_, i) => i + 1).sort((a, b) => xs[a] - xs[b]);
  const up = Int32Array.from(ys, (_, i) => i + 1);           //@ begin
  const down = Int32Array.from(ys, (_, i) => i - 1);         //@ begin
  const remove = (q, above, below) => {  // gives the gap that q leaves behind
    above[below[q]] = above[q];
    below[above[q]] = below[q];
    return ys[above[q]] - ys[below[q]];
  };
  let gap = 0, best = 0, first = 0;
  for (let i = 0; i <= n; i++) gap = Math.max(gap, ys[i + 1] - ys[i]);             //@ begin
  for (const left of [0, ...across.map((q) => xs[q])]) {
    while (first < n && xs[across[first]] <= left) {
      gap = Math.max(gap, remove(across[first], up, down));  //@ left
      first++;                                               //@ left
    }
    const above = up.slice(), below = down.slice();          //@ copy
    let widest = gap, right = width;                         //@ copy
    for (let k = n - 1; k >= first; k--) {
      best = Math.max(best, (right - left) * widest);        //@ area
      right = xs[across[k]];                                 //@ remove
      widest = Math.max(widest, remove(across[k], above, below));                  //@ remove
    }
    best = Math.max(best, (right - left) * widest);          //@ last
  }
  return best;                                               //@ end
}
` } }],
}
