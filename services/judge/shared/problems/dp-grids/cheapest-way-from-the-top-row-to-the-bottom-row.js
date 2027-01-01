// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'easy',
  sections: ['matrices'],
  call: {
    name: 'lowestScore',
    takes: { board: { type: 'int[][]', label: 'Numbers on the board', min: -1000, max: 1000, least: 1, upTo: 200, most: 5 } },
    gives: 'int',
    valid({ board }) {
      if (!board[0].length || board.some((row) => row.length !== board[0].length)) return 'All rows of the board need the same number of fields, at least one.'
      if (board[0].length > 200) return 'At most 200 fields in a row, please.'
    },
  },
  examples: [
    { in: { board: [[2, 1, 3, 8], [4, 1, 7, 1], [4, 6, 9, 0], [-1, 4, 0, 2]] }, out: 4, why: '3 + 1 + 0 + 0 = 4, first to the right, then straight down, then to the left. The way over both fields with a 1 on the left ends with at least 1 + 1 + 4 - 1 = 5.' },
    { in: { board: [[5], [-7], [1]] }, out: -1, why: 'With one column there is only the way straight down: 5 - 7 + 1.' },
    { in: { board: [[6, 3, 9]] }, out: 3, why: 'There is only one row. The marble passes one field, and you choose the lowest one.' },
  ],
  hidden: [
    { name: 'A single field', in: { board: [[4]] }, breaks: 'Beginning with 0 as the lowest score so far. The only score on this board is 4, and it never gets below 0.' },
    { name: 'One column', in: { board: [[2], [-3], [4]] }, breaks: 'Treating the places beside the board as fields with the number 0. The marble would come in from outside and skip the 2.', catches: ['Counts the outside of the board as 0'] },
    { name: 'Two ends', in: { board: [[1, 0], [0, 5]] }, breaks: 'Giving back the last field of the last row. The marble may leave the board anywhere, and here the left end is better.', catches: ['Takes the last field as the end'] },
    { name: 'A step to the left', in: { board: [[3, 1], [1, 5], [1, 1]] }, breaks: 'Comparing only two fields above, as in a triangle. The best way begins on the right and falls to the left.', catches: ['Looks only straight up and to the left'] },
    { name: 'Two rows at once', in: { board: [[1, 6], [6, 2]] }, breaks: 'Writing the new row over the old one. When the second field is worked out, its neighbour on the left belongs to the new row already.', catches: ['Changes the row while it still reads it'] },
    { name: 'Good fields far apart', in: { board: [[1, 9, 9], [9, 9, 1]] }, breaks: 'Adding the lowest number of each row. The marble cannot get from the 1 on the left to the 1 on the right.', catches: ['Adds the smallest number of each row'] },
    { name: 'A tempting field', in: { board: [[8, 0, 4], [0, 5, 0], [6, 2, 0]] }, breaks: 'Always falling onto the lowest number below. From the 0 at the top both slanting fields are 0, but only the right one leads to another 0.', catches: ['Always falls onto the smallest number below'] },
    { name: 'Every field lowers the score', in: { board: [[-2, -6, -1], [-3, -1, -4], [-5, -2, -3]] }, breaks: 'Stopping a way as soon as its score is higher than the best one so far. With negative numbers it can still get lower later.' },
    { name: 'Largest size, high numbers', size: 200, make: (r, n) => ({ board: r.list(n, () => Array(n).fill(1000)) }), want: ({ board }) => 1000 * board.length, breaks: 'Starting the comparison with a number such as 9,999 in place of infinity. Here every score is 200,000.', catches: ['every-way', 'Counts the outside of the board as 0'] },
    { name: 'Largest size, all negative', size: 200, make: (r, n) => ({ board: r.list(n, () => Array(n).fill(-1000)) }), want: ({ board }) => -1000 * board.length, breaks: 'Trying every way. All of them have the same score of -200,000, so none can be left out early.', catches: ['every-way'] },
    { name: 'Largest size, a late reward', size: 200, make: (r, n) => ({ board: r.list(n, (i) => r.list(n, (c) => (2 * i >= n && c === n - 1 ? -1000 : c))) }), breaks: 'Falling onto the lowest number each time. That leads to the left edge, and the reward lies at the right edge in the lower half.', catches: ['every-way', 'Always falls onto the smallest number below'] },
    { name: 'One very wide row', size: 200, make: (r, n) => ({ board: [r.ints(n, -1000, 1000)] }), want: ({ board }) => Math.min(...board[0]), breaks: 'Code that needs a second row. Here the start is the end as well, and the answer is the lowest number of the row.', catches: ['Takes the last field as the end'] },
    { name: 'One very high column', size: 200, make: (r, n) => ({ board: r.list(n, () => [r.int(-1000, 1000)]) }), want: ({ board }) => board.reduce((s, [x]) => s + x, 0), breaks: 'Reading beside the board. With one column there is neither a left nor a right neighbour in any row.', catches: ['Counts the outside of the board as 0'] },
    { name: 'Largest size, by chance', size: 200, make: 'random', breaks: 'Adding the lowest number of each row. With 200 columns these numbers lie far apart, and no marble can reach them all.', catches: ['every-way', 'Adds the smallest number of each row', 'Changes the row while it still reads it'] },
  ],
  random: (r, n) => { const rows = n ?? r.int(1, 5), cols = n ?? r.int(1, 4), [a, b] = n ? [-1000, 1000] : r.pick([[-4, 9], [0, 5], [-9, 3]]); return { board: r.list(rows, () => r.ints(cols, a, b)) } },
  approaches: [{ code: { js: `
function lowestScore(board) {
  const cols = board[0].length;
  let low = board[0];                                      //@ begin
  for (let r = 1; r < board.length; r++) {
    const now = new Array(cols);
    for (let c = 0; c < cols; c++) {
      let best = low[c];                                   //@ field
      if (c > 0) best = Math.min(best, low[c - 1]);        //@ field
      if (c < cols - 1) best = Math.min(best, low[c + 1]);   //@ field
      now[c] = board[r][c] + best;                         //@ field
    }
    low = now;
  }
  return Math.min(...low);                                 //@ end
}
` } }],
}
