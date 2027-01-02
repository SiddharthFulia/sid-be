// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const join = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : `${list[0]}`)
const some = (k, one) => (k === 1 ? `1 ${one}` : `${k} ${one}s`)
const paint = (rows, cols, free) => range(0, rows).map((r) => range(0, cols).map((c) => (free(r, c) ? '.' : '#')).join(''))
const sizes = (r, many, wide, tall) => range(0, many).map(() => [r.int(1, wide), r.int(1, tall)])
export default {
  level: 'very hard',
  sections: ['stacks-and-queues', 'offline-methods'],
  call: {
    name: 'placesFor',
    takes: {
      wall: { type: 'string[]', label: 'Rows of the wall', least: 1, upTo: 1000, most: 5 },
      paintings: { type: 'int[][]', label: 'Width and height', min: 1, max: 1000, least: 1, upTo: 50000, most: 6 },
    },
    gives: 'int[]',
    valid({ wall, paintings }) {
      const cols = wall[0].length
      if (!cols || wall.some((row) => row.length !== cols)) return 'Wall: all rows need the same number of squares, at least one.'
      if (cols > 1000) return 'Wall: at most 1,000 squares in a row.'
      if (wall.some((row) => /[^.#]/.test(row))) return 'Wall: use . for a free square and # for one that is taken.'
      if (paintings.some((p) => p.length !== 2)) return 'Paintings: each one needs two numbers, its width and its height.'
    },
  },
  examples: [
    { in: { wall: ['....#.', '....#.', '.....#', '......'], paintings: [[2, 2], [3, 1], [1, 3], [4, 2]] }, out: [10, 11, 8, 4], why: 'The last painting is 4 wide and 2 high. At the left edge it can hang at three heights, and at the lowest of them also one square further to the right.' },
    { in: { wall: ['...', '#..'], paintings: [[2, 2], [2, 3], [3, 1]] }, out: [1, 0, 1], why: 'The first one fits only into the lower right corner. The second is higher than the wall, and the third needs the whole upper row.' },
    { in: { wall: ['##', '##'], paintings: [[1, 1]] }, out: [0], why: 'Nothing is free, not even for the smallest painting.' },
  ],
  hidden: [
    { name: 'One free square', in: { wall: ['.'], paintings: [[1, 1], [1, 2], [2, 1]] }, breaks: 'Reading beyond the table. The two other paintings are larger than the wall.' },
    { name: 'One row', in: { wall: ['...#....'], paintings: [[1, 1], [3, 1], [4, 1], [5, 1], [1, 2]] }, breaks: 'Forgetting the run that touches the right edge. Nothing taken follows that would end it.', catches: ['Forgets runs at the right edge'] },
    { name: 'One column', in: { wall: ['.', '.', '#', '.', '.', '.'], paintings: [[1, 1], [1, 2], [1, 3], [2, 1], [3, 1]] }, breaks: 'Swapping width and height. A high painting fits here, a wide one never does.', catches: ['Mixes up width and height'] },
    { name: 'Wide enough for two', in: { wall: ['.....#', '#....#'], paintings: [[2, 1], [2, 2], [4, 1]] }, breaks: 'Counting how many of the paintings hang side by side. Places may overlap, so 2 fits into 5 squares four times.', catches: ['Counts paintings side by side'] },
    { name: 'A staircase', in: { wall: ['.....', '#....', '##...', '###..', '####.'], paintings: [[1, 1], [2, 2], [3, 3], [1, 4], [4, 1], [2, 3]] }, breaks: 'Dropping the columns that are lower than the next one. On a staircase each of them is the start of a run of its own.', catches: ['Counts runs instead of places'] },
    { name: 'All heights alike', in: { wall: ['....', '....', '....'], paintings: [[1, 1], [4, 3], [2, 3], [3, 2]] }, breaks: 'Starting a new run at each column although the height stays the same. Here every lower edge has just one.', catches: ['Counts runs instead of places'] },
    { name: 'A lamp in the middle', in: { wall: ['.....', '.....', '..#..', '.....', '.....'], paintings: [[2, 2], [3, 2], [2, 5], [5, 2], [3, 3]] }, breaks: 'Forgetting that a run gets wider again below the lamp. Its left and right part are runs of their own only up to there.', catches: ['Counts narrow runs inside wide ones again'] },
    { name: 'Thirty rows of forty', size: 40, make: (r, n) => ({ wall: paint(Math.max(1, n - 10), n, () => r.chance(0.9)), paintings: sizes(r, n, Math.min(8, n), Math.min(8, n)) }), breaks: 'A table with as many rows as columns. Only a wall that is not square shows it.', catches: ['Mixes up width and height', 'Counts runs instead of places'] },
    { name: 'Largest size, an empty wall', size: 1000, make: 'worst', breaks: 'Trying all places for each painting. All of them are free, so none of the 50,000 searches ends early.', catches: ['try-every-place'] },
    { name: 'Largest size, few lamps', size: 1000, make: 'random', breaks: 'Walking up from each square until something is in the way. With so few lamps that is often hundreds of rows.', catches: ['try-every-place', 'Counts narrow runs inside wide ones again'] },
    { name: 'Largest size, a large staircase', size: 1000, make: (r, n) => ({ wall: paint(n, n, (i, k) => k >= i), paintings: sizes(r, 50 * n, n, n) }), breaks: 'Writing a run down for each of its heights. Here every lower edge has up to a thousand runs with different heights.', catches: ['try-every-place'] },
    { name: 'Largest size, half of it taken', size: 1000, make: (r, n) => ({ wall: paint(n, n, () => r.chance(0.5)), paintings: sizes(r, 50 * n, Math.min(6, n), Math.min(6, n)) }), breaks: 'Giving each run an entry in a list and walking through the list for every painting. There are more than 300,000 runs.', catches: ['try-every-place'] },
    { name: 'One very long row', size: 1000, make: (r, n) => ({ wall: paint(1, n, () => r.chance(0.98)), paintings: sizes(r, n, Math.max(1, n >> 2), 1) }), breaks: 'Sizing the table by the longer side in both directions, or by the shorter one. The wall has one row and 1,000 columns.', catches: ['Counts runs instead of places'] },
  ],
  random(r, n) {
    if (n) return { wall: paint(n, n, () => r.chance(0.9999)), paintings: sizes(r, 50 * n, n, n) }
    const rows = r.int(1, 5), cols = r.int(1, 6), share = r.pick([0.6, 0.8, 0.95])
    return { wall: paint(rows, cols, () => r.chance(share)), paintings: sizes(r, r.int(1, 6), cols + 1, rows + 1) }
  },
  worst: (n) => ({ wall: paint(n, n, () => true), paintings: range(0, 50 * n).map((i) => [1 + (i * 7) % n, 1 + (i * 13) % n]) }),
  approaches: [{ code: { js: `
function placesFor(wall, paintings) {
  const rows = wall.length, cols = wall[0].length;
  const numbers = () => new Int32Array(cols + 2);
  const runs = Array.from({ length: rows + 2 }, numbers);   // by height and width
  const height = numbers(), edges = numbers(), talls = numbers();         // stack
  for (const row of wall) {
    let size = 1;                                    // a height of 0 always lies below
    for (let c = 0; c <= cols; c++) {
      const h = row[c] === '.' ? height[c] + 1 : 0;  //@ grow
      height[c] = h;                                 //@ grow
      let left = c;
      while (talls[size - 1] > h) {                  //@ stack
        size--;                                      //@ stack
        left = edges[size];                          //@ stack
        runs[talls[size]][c - left]++;               //@ marks
        runs[Math.max(talls[size - 1], h)][c - left]--;            //@ marks
      }
      if (talls[size - 1] < h) {                     //@ stack
        talls[size] = h;
        edges[size++] = left;
      }
    }
  }
  for (let h = rows; h > 0; h--) {                   //@ sum
    for (let w = 1; w <= cols; w++) runs[h][w] += runs[h + 1][w];          //@ down
  }
  for (let h = 1; h <= rows; h++) {
    let many = 0, total = 0;                         //@ wide
    for (let w = cols; w > 0; w--) {                 //@ wide
      many += runs[h][w];                            //@ wide
      total += many;                                 //@ wide
      runs[h][w] = total;                            //@ wide
    }
  }
  return paintings.map(([wide, tall]) =>             //@ read
    (tall <= rows && wide <= cols ? runs[tall][wide] : 0));        //@ read
}
` } }],
}
