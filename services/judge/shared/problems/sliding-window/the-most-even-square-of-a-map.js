// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const hills = (r, rows, cols) => { const a = r.int(60, 110), b = r.int(60, 110); return range(0, rows).map((i) => range(0, cols).map((j) => Math.round(4400 + 2500 * Math.sin(i / a) * Math.cos(j / b) + 1500 * Math.sin((i + 2 * j) / 160)) + r.int(0, 90))) }
export default {
  level: 'hard',
  sections: ['matrices', 'stacks-and-queues'],
  call: {
    name: 'smallestDrop',
    takes: {
      heights: { type: 'int[][]', label: 'Heights, row by row', min: 0, max: 9000, least: 1, upTo: 700, most: 5 },
      k: { type: 'int', label: 'Side of the tent k', min: 1, max: 700, most: 5 },
    },
    gives: 'int',
    valid({ heights, k }) {
      if (!heights[0].length || heights.some((row) => row.length !== heights[0].length)) return 'Heights: all rows need the same number of fields, at least one.'
      if (heights[0].length > 700) return 'Heights: at most 700 fields in a row.'
      const side = Math.min(heights.length, heights[0].length)
      if (k > side) return `Side of the tent k: on this pasture it can be ${side} at most.`
    },
  },
  examples: [
    { in: { heights: [[1, 10, 4, 5, 19], [14, 9, 10, 9, 6], [17, 14, 9, 11, 15], [12, 7, 10, 10, 10]], k: 3 }, out: 7, why: 'With rows 1 to 3 and columns 1 to 3 under the tent, the heights go from 7 to 14. The other five places have differences from 9 to 16.' },
    { in: { heights: [[30, 31, 33, 36, 40, 45]], k: 1 }, out: 0, why: 'A tent on one single field always stands even.' },
    { in: { heights: [[5, 5], [8, 8], [8, 7], [2, 7]], k: 2 }, out: 1, why: 'Rows 1 and 2 hold 8, 8, 8 and 7. No other two rows are that close.' },
  ],
  hidden: [
    { name: 'One field', in: { heights: [[412]], k: 1 }, breaks: 'Starting the lowest value at 0. It is 412 here, and so is the highest.' },
    { name: 'A hole in the middle', in: { heights: [[6, 6, 6, 9], [6, 0, 6, 7], [6, 6, 6, 8]], k: 3 }, breaks: 'Looking at the corners only. Four times 6 seems perfect, but the tent pole would stand in a hole.', catches: ['Looks only at the corners'] },
    { name: 'A gentle slope', in: { heights: [[1, 3, 5, 9], [3, 5, 7, 9], [5, 7, 9, 12]], k: 3 }, breaks: 'Looking for the largest step between two neighbours. On a slope each step is small, and from end to end it is 8 all the same.', catches: ['Takes the largest step between neighbours'] },
    { name: 'Every row is flat', in: { heights: [[2, 2, 2], [9, 9, 9], [4, 4, 4]], k: 2 }, breaks: 'Comparing within each row and keeping the worst row. The step from one row to the next is missed.', catches: ['Looks at each row by itself'] },
    { name: 'The last place of all', in: { heights: [[9, 1, 8, 2], [2, 7, 0, 9], [8, 1, 5, 5], [3, 9, 5, 6]], k: 2 }, breaks: 'Ending the loops one place too early. The even corner is at the bottom right.', catches: ['Leaves out the last places'] },
    { name: 'Between two tents', in: { heights: [[0, 7, 7, 1], [9, 7, 6, 3]], k: 2 }, breaks: 'Moving the tent by its whole width. The best place begins at column 1.', catches: ['Moves on by a whole tent'] },
    { name: 'A wide strip', in: { heights: [[1, 9, 2, 8, 4, 4], [7, 0, 9, 1, 5, 4]], k: 2 }, breaks: 'Using the number of rows for the columns as well. The even part is far to the right.', catches: ['Takes the pasture for a square'] },
    { name: 'A high strip', in: { heights: [[3, 9], [8, 1], [0, 7], [9, 2], [6, 6], [6, 5]], k: 2 }, breaks: 'Using the number of columns for the rows as well. The even part is at the very bottom.', catches: ['Takes the pasture for a square'] },
    { name: 'From the shore to the summit', in: { heights: [[0, 9000], [9000, 0]], k: 2 }, breaks: 'Beginning with a best difference that is too small. This is the largest answer there can be.' },
    { name: 'Largest size, hills', size: 700, make: (r, n) => ({ heights: hills(r, n, n), k: Math.max(1, n >> 1) }), breaks: 'Looking at 122,500 fields for each of 123,201 places.', catches: ['each-place'] },
    { name: 'Largest size, down a slope', size: 700, make: (r, n) => ({ heights: range(0, n).map((i) => range(0, n).map((j) => 6 * (2 * n - 2 - i - j))), k: Math.max(1, n >> 1) }), want: ({ k }) => 12 * (k - 1), breaks: 'Searching a whole band again when its highest field has left. On a slope that happens at every single move.', catches: ['each-place'] },
    { name: 'Largest size, a small tent', size: 700, make: (r, n) => ({ heights: hills(r, n, n), k: Math.min(3, n) }), breaks: 'Anything that works only for a large tent. Here there are 487,204 places to compare.', near: ['each-place: python'] },
    { name: 'Largest size, tent over everything', size: 700, make: (r, n) => ({ heights: range(0, n).map(() => r.ints(n, 1, 8999)), k: n }), breaks: 'Trusting a few fields. All 490,000 are under the tent, and the highest and the lowest can be anywhere.', catches: ['Looks only at the corners'] },
  ],
  random: (r, n = r.int(1, 5)) => {
    if (n > 5) return { heights: hills(r, n, n), k: n >> 1 }
    const cols = r.int(1, 5), top = r.pick([3, 9, 20])
    return { heights: range(0, n).map(() => r.ints(cols, 0, top)), k: r.int(1, Math.min(n, cols)) }
  },
  worst: (n) => ({ heights: range(0, n).map((i) => range(0, n).map((j) => 2 * n - 2 - i - j)), k: Math.max(1, n >> 1) }),
  approaches: [{ code: { js: `
function smallestDrop(heights, k) {
  const high = slide(heights, k);
  const low = slide(heights.map((row) => row.map((h) => -h)), k);   //@ low
  let best = Infinity;
  for (let r = 0; r < high.length; r++) {            //@ compare
    for (let c = 0; c < high[0].length; c++) {       //@ compare
      best = Math.min(best, high[r][c] + low[r][c]); //@ compare
    }
  }
  return best;                                       //@ end
}

function slide(grid, k) {
  const wide = grid.map((row) => highest(row, k));   //@ across
  const columns = wide[0].map((_, c) => wide.map((row) => row[c]));   //@ down
  return columns.map((column) => highest(column, k));   //@ down
}

function highest(line, k) {
  const queue = [], tops = [];
  let front = 0;
  for (let i = 0; i < line.length; i++) {
    while (queue.length > front && line[queue[queue.length - 1]] <= line[i]) queue.pop();  //@ drop
    queue.push(i);                                   //@ put
    if (queue[front] <= i - k) front++;              //@ leave
    if (i >= k - 1) tops.push(line[queue[front]]);   //@ show
  }
  return tops;
}
` } }],
}
