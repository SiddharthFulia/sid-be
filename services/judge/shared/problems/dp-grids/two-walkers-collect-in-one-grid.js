// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'hard',
  sections: ['matrices'],
  call: {
    name: 'mostEggs',
    takes: { eggs: { type: 'int[][]', label: 'Eggs on each field', min: 0, max: 1000, least: 1, upTo: 60, most: 4 } },
    gives: 'int',
    valid({ eggs }) {
      if (!eggs[0].length || eggs.some((row) => row.length !== eggs[0].length)) return 'All rows of the slope need the same number of fields, at least one.'
      if (eggs[0].length > 60) return 'At most 60 fields in a row, please.'
    },
  },
  examples: [
    { in: { eggs: [[2, 0, 2, 1], [1, 0, 4, 0], [2, 1, 2, 4], [4, 7, 0, 0]] }, out: 23, why: 'The first child takes 2 + 1 + 2 + 4 = 9 along the left edge, the second one 1 + 4 + 2 + 7 = 14. If the first child took the 7 for its own best way of 12, the second one would find only 10.' },
    { in: { eggs: [[5], [3], [4]] }, out: 12, why: 'With one column both children go the same way from start to end. Every field counts once: 5 + 3 + 4.' },
    { in: { eggs: [[3, 8, 2]] }, out: 5, why: 'There is only one row, so nobody takes a step. The children stand in the corners, and the 8 stays where it is.' },
  ],
  hidden: [
    { name: 'A single field', in: { eggs: [[6]] }, breaks: 'Counting for each child alone. Both stand on the same field from the start, and its 6 eggs are there only once.', catches: ['Counts a shared field twice'] },
    { name: 'One row, treasure in the middle', in: { eggs: [[1, 9, 2]] }, breaks: 'Starting with every pair of columns. The children stand in the corners and never get to the 9.', catches: ['Lets the children start anywhere'] },
    { name: 'Two columns', in: { eggs: [[1, 1], [0, 8], [6, 0]] }, breaks: 'Code that expects a free column between the children. Here each one has all steps that exist.' },
    { name: 'A narrow pass', in: { eggs: [[1, 0, 1], [0, 9, 0], [1, 0, 1]] }, breaks: 'Counting the 9 for each child. The best way of both leads through the middle, but its eggs are there only once.', catches: ['Counts a shared field twice'] },
    { name: 'Only one field is worth it', in: { eggs: [[0], [7]] }, breaks: 'Code that never lets both children stand on one field. With a single column they have no other choice.', catches: ['Never lets the children meet'] },
    { name: 'Good for one, bad for two', in: { eggs: [[1, 0, 0], [5, 6, 0]] }, breaks: 'Sending one child after the other. The first one goes for the 6, and then nothing is left within reach of the second.', catches: ['Sends one child after the other'] },
    { name: 'The first takes too much', in: { eggs: [[1, 0, 3], [3, 5, 0], [4, 0, 0]] }, breaks: 'The same over two steps. The first child alone does best with 5 and 4, but together 3 and 4 for it and the 5 for the other bring more.', catches: ['Sends one child after the other'] },
    { name: 'They part and turn', in: { eggs: [[1, 0, 0, 1], [6, 0, 6, 0], [0, 7, 0, 7]] }, breaks: 'Moving both children in the same direction. Here one goes straight while the other one goes slantwise.', catches: ['Moves both the same way'] },
    { name: 'Everything on the right', in: { eggs: [[1, 0, 0, 1], [0, 0, 6, 7]] }, breaks: 'A column of −1. In some languages that is the last column, so a child leaves on the left and comes in on the right.', catches: ['Walks out on one side and in on the other'] },
    { name: 'Largest size, one lane of eggs', size: 60, make: (r, n) => ({ eggs: r.list(n, () => r.list(n, (c) => (c === n >> 1 ? 1000 : 0))) }), want: () => 31000, breaks: 'Counting the lane twice when both reach it. One child gets there halfway down, and after that the other one cannot add anything.', catches: ['Counts a shared field twice', 'every-pair-of-ways'] },
    { name: 'Largest size, full of eggs', size: 60, make: (r, n) => ({ eggs: r.list(n, () => Array(n).fill(1000)) }), want: () => 120000, breaks: 'Trying every pair of ways. All are equally good here, so nothing can be skipped.', catches: ['every-pair-of-ways'] },
    { name: 'Largest size, two lanes of eggs', size: 60, make: (r, n) => ({ eggs: r.list(n, () => r.list(n, (c) => (c === 29 ? 900 : c === 31 ? 1000 : 0))) }), want: () => 59900, breaks: 'Sending one child after the other. The first one crosses over to the richer lane, and then the second one has to cross as well.', catches: ['Sends one child after the other', 'every-pair-of-ways'] },
    { name: 'Largest size, by chance', size: 60, make: 'random', breaks: 'Moving both in the same direction, which leaves only three steps in each row. Nine are possible.', catches: ['Moves both the same way', 'every-pair-of-ways'] },
  ],
  random: (r, n) => { const rows = n ?? r.int(1, 4), cols = n ?? r.int(1, 4); return { eggs: r.list(rows, () => r.ints(cols, 0, n ? r.pick([9, 200, 1000]) : 9)) } },
  approaches: [{ code: { js: `
function mostEggs(eggs) {
  const cols = eggs[0].length, last = cols - 1;
  const blank = () => Array.from({ length: cols }, () => new Array(cols).fill(-1));
  let best = blank();                                      //@ begin
  best[0][last] = eggs[0][0] + (last ? eggs[0][last] : 0);   //@ begin
  for (let r = 1; r < eggs.length; r++) {                  //@ each
    const next = blank();
    for (let a = 0; a < cols; a++) {
      for (let b = 0; b < cols; b++) {
        if (best[a][b] < 0) continue;
        for (let x = Math.max(0, a - 1); x <= Math.min(last, a + 1); x++) {
          for (let y = Math.max(0, b - 1); y <= Math.min(last, b + 1); y++) {
            const here = eggs[r][x] + (x !== y ? eggs[r][y] : 0);   //@ go
            next[x][y] = Math.max(next[x][y], best[a][b] + here);   //@ go
          }
        }
      }
    }
    best = next;
  }
  return Math.max(...best.map((line) => Math.max(...line)));   //@ end
}
` } }],
}
