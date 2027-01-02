// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`
const drawn = (r, h, n, isLand) => range(0, h).map((y) => range(0, n).map((x) => (isLand(y, x) ? '#' : '.')).join(''))
export default {
  level: 'very hard',
  sections: ['matrices', 'graph-search'],
  call: {
    name: 'islandsShown',
    takes: {
      chart: { type: 'string[]', label: 'Rows of the map', least: 1, upTo: 8, most: 6 },
      width: { type: 'int', label: 'Columns in the window', min: 1, max: 50000, most: 8 },
    },
    gives: 'int[]',
    valid({ chart, width }) {
      if (!chart[0].length || chart.some((row) => row.length !== chart[0].length)) return 'Map: all rows need the same number of cells, at least one.'
      if (chart[0].length > 50000) return 'Map: at most 50,000 cells in a row.'
      if (chart.some((row) => /[^#.]/.test(row))) return 'Map: use # for land and . for water.'
      if (width > chart[0].length) return `The window can’t be wider than the map, and that has ${many(chart[0].length, 'column')}.`
    },
  },
  examples: [
    { in: { chart: ['..##.##.', '###.###.', '#.#..##.', '######.#'], width: 5 }, out: [2, 1, 1, 3], why: 'In the first picture the cell in column 5 of the second row stands alone, because its neighbour in column 6 isn’t shown yet. In the last one the upper cell of column 4 has lost the land to its left, and another island has come in at the bottom right.' },
    { in: { chart: ['#.#', '###'], width: 1 }, out: [1, 1, 1], why: 'Each picture shows a single column. In all three the land is in one piece.' },
    { in: { chart: ['#..#.', '.#..#'], width: 2 }, out: [2, 1, 1, 2], why: 'Cells that touch only at a corner don’t belong together.' },
  ],
  hidden: [
    { name: 'No land at all', in: { chart: ['....', '....'], width: 2 }, breaks: 'Starting to count at 1. There is only water, so every picture shows 0.' },
    { name: 'One column at a time', in: { chart: ['##.#', '.###', '##..', '#.##'], width: 1 }, breaks: 'Joining cells with a column that isn’t in the picture. Here each column stands alone.', catches: ['Counts the islands of the whole map', 'Lets joints count for ever'] },
    { name: 'The whole map', in: { chart: ['####.', '#..#.', '####.', '....#'], width: 5 }, breaks: 'Taking one picture too many or too few. The window is as wide as the map, so there is a single one.', catches: ['Subtracts every pair of neighbours', 'Forgets the lakes', 'Joins land at corners'] },
    { name: 'The bridge leaves', in: { chart: ['####.', '#....', '#####', '#....', '####.'], width: 3 }, breaks: 'Counting the islands of the whole map. Three arms hang on column 1, and as soon as it is gone they are islands.', catches: ['Counts the islands of the whole map', 'Lets joints count for ever'] },
    { name: 'The bridge comes late', in: { chart: ['.####', '....#', '#####'], width: 4 }, breaks: 'Calling two arms one island before the column that joins them is shown.', catches: ['Counts the islands of the whole map', 'Lets joints count for ever'] },
    { name: 'A lake in the land', in: { chart: ['#####.', '#...##', '#####.'], width: 5 }, breaks: 'Subtracting one for each pair of neighbours. Around a lake there is one joint more than it takes.', catches: ['Subtracts every pair of neighbours', 'Forgets the lakes', 'Leaves out the newest joint of a ring', 'Lets joints count for ever'] },
    { name: 'Ring after ring', in: { chart: ['#######', '.#.#.#.', '#######'], width: 4 }, breaks: 'Leaving out the joint that closes a ring. It is the newest one, and it is still needed when the older ones have left.', catches: ['Subtracts every pair of neighbours', 'Forgets the lakes', 'Leaves out the newest joint of a ring', 'Lets joints count for ever'] },
    { name: 'Nothing but land', in: { chart: ['######', '######', '######'], width: 2 }, breaks: 'Mistakes with many small rings. Each square of four cells closes one.', catches: ['Subtracts every pair of neighbours', 'Lets joints count for ever'] },
    { name: 'Corners do not count', in: { chart: ['#.#.#.', '.#.#.#', '#.#.#.'], width: 3 }, breaks: 'Joining land that touches only at a corner. Every cell is an island of its own.', catches: ['Joins land at corners'] },
    { name: 'A single row', in: { chart: ['##.###.#.##'], width: 4 }, breaks: 'Code that needs a neighbour above or below.', catches: ['Lets joints count for ever'] },
    { name: 'Largest size, by chance', size: 50000, make: (r, n) => ({ chart: drawn(r, 8, n, () => r.int(1, 100) <= 62), width: n >> 1 }), breaks: 'Counting each picture anew. 25,001 pictures of 200,000 cells are 5 billion cells.', catches: ['Counts the islands of the whole map', 'Subtracts every pair of neighbours', 'Forgets the lakes', 'Leaves out the newest joint of a ring', 'Lets joints count for ever', 'Joins land at corners', 'flood-each-picture'] },
    { name: 'Largest size, all land', size: 50000, make: (r, n) => ({ chart: drawn(r, 8, n, () => true), width: n >> 1 }), want: ({ chart, width }) => Array(chart[0].length - width + 1).fill(1), breaks: 'Searching for the oldest joint of a ring by walking along it. In a map full of land each new column closes 7 rings.', catches: ['Subtracts every pair of neighbours', 'Lets joints count for ever', 'Joins land at corners', 'flood-each-picture'] },
    { name: 'Largest size, four long arms', size: 50000, make: (r, n) => ({ chart: drawn(r, 8, n, (y, x) => y % 2 === 0 || x === n >> 1), width: n >> 1 }), want: ({ chart, width }) => range(0, chart[0].length - width + 1).map((first) => (first <= width && width < first + width ? 1 : 4)), breaks: 'Believing that an island stays in one piece. Four arms run along the whole map, and only one column joins them.', catches: ['Counts the islands of the whole map', 'Lets joints count for ever', 'Joins land at corners', 'flood-each-picture'] },
    { name: 'Largest size, everything in one picture', size: 50000, make: (r, n) => ({ chart: drawn(r, 8, n, (y, x) => (y % 2 === 0) || x % 2 === 0), width: n }), want: () => [1], breaks: 'Spreading with a function that calls itself. A single island has 300,000 cells, and the calls would lie as deep.', catches: ['Subtracts every pair of neighbours', 'Forgets the lakes', 'Joins land at corners'] },
    { name: 'Largest size, a narrow window', size: 50000, make: (r, n) => ({ chart: drawn(r, 8, n, () => r.int(1, 100) <= 70), width: Math.min(n, 80) }), breaks: 'Keeping joints that have long left the picture. Each joint counts for at most 80 pictures here.', catches: ['Counts the islands of the whole map', 'Subtracts every pair of neighbours', 'Forgets the lakes', 'Leaves out the newest joint of a ring', 'Lets joints count for ever', 'Joins land at corners', 'flood-each-picture: python'], near: ['flood-each-picture: js, java, cpp'] },
  ],
  random(r, n) {
    if (n) return { chart: drawn(r, 4, n, () => r.int(1, 10) <= 6), width: Math.max(1, n >> 2) }
    const h = r.int(1, 4), length = r.int(1, 8), part = r.pick([4, 6, 8])
    return { chart: drawn(r, h, length, () => r.int(1, 10) <= part), width: r.int(1, length) }
  },
  worst: (n) => ({ chart: range(0, 4).map((y) => range(0, n).map((x) => (y % 3 === 0 || x % 3 === 0 ? '#' : '.')).join('')), width: Math.max(1, n >> 1) }),
  approaches: [{ code: { js: `
function islandsShown(chart, width) {
  const height = chart.length, length = chart[0].length;
  const isLand = (r, c) => c >= 0 && chart[r][c] === '#';
  const change = new Int32Array(length + width + 1), group = new Int32Array(2 * height);
  const root = (x) => {
    while (group[x] !== x) x = group[x];
    return x;
  };
  const shown = [];
  let links = [], land = 0, joints = 0;          //@ begin
  for (let c = 0; c < length; c++) {
    const fresh = [], kept = [];
    for (let r = 1; r < height; r++) {
      if (isLand(r - 1, c) && isLand(r, c)) fresh.push([height + r - 1, height + r, c]);   //@ fresh
    }
    for (let r = 0; r < height; r++) {
      if (isLand(r, c - 1) && isLand(r, c)) fresh.push([r, height + r, c - 1]);   //@ fresh
      if (isLand(r, c)) land++;
      if (isLand(r, c - width)) land--;          //@ land
    }
    for (let x = 0; x < 2 * height; x++) group[x] = x;
    for (const list of [fresh, links]) {
      for (const [from, to, left] of list) {
        const a = root(from), b = root(to);
        if (a === b) {
          if (list === links && left + width > c) {
            change[c]--;                         //@ ring
            change[left + width]++;              //@ ring
          }
          continue;
        }
        if (list === fresh) {
          change[c]++;                           //@ join
          change[left + width]--;                //@ join
        }
        if (a >= height && b >= height) kept.push([a - height, b - height, left]);   //@ pass
        group[Math.min(a, b)] = Math.max(a, b);
      }
    }
    links = kept;                                //@ pass
    joints += change[c];
    if (c >= width - 1) shown.push(land - joints);   //@ note
  }
  return shown;                                  //@ end
}
` } }],
}
