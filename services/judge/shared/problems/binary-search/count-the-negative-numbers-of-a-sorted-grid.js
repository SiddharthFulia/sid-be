// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const falling = (list) => [...list].sort((a, b) => b - a)
export default {
  level: 'easy',
  sections: ['matrices', 'two-pointers'],
  call: {
    name: 'countFrost',
    takes: { temps: { type: 'int[][]', label: 'Temperatures', min: -100, max: 100, least: 1, upTo: 1000, most: 6 } },
    gives: 'int',
    valid({ temps }) {
      const cols = temps[0].length
      if (!cols || temps.some((row) => row.length !== cols)) return 'Temperatures: all rows need the same number of weeks, at least one.'
      if (cols > 1000) return 'Temperatures: at most 1,000 weeks.'
      if (temps.some((row, r) => row.some((x, c) => (c && row[c - 1] < x) || (r && temps[r - 1][c] < x)))) return 'Temperatures: no number may be higher than the one to its left or the one above it.'
    },
  },
  examples: [
    { in: { temps: [[7, 4, 4, 1, 0, 0], [4, 3, 0, 0, -1, -1], [2, -1, -1, -2, -3, -6]] }, out: 7, why: 'The rows have 0, 2 and 5 readings below 0. The four zeros do not count.' },
    { in: { temps: [[5], [2], [0], [0]] }, out: 0, why: 'Four thermometers and only one week. The two highest show exactly 0, and that is not below 0.' },
    { in: { temps: [[-1, -1, -6]] }, out: 3, why: 'A single thermometer, and it shows frost in all three weeks.' },
  ],
  hidden: [
    { name: 'One reading of 0', in: { temps: [[0]] }, breaks: 'Taking 0 for frost, or a search in the row that always ends at some reading, also when none is below 0.', catches: ['Counts 0 as frost', 'Finds frost in every row'] },
    { name: 'One reading of -1', in: { temps: [[-1]] }, breaks: 'A border that cannot move in front of the first week. Here not a single week is without frost.' },
    { name: 'Frost only at the top', in: { temps: [[5, 4], [3, 1], [-1, -2]] }, breaks: 'Ending at the first row without frost. That is right from the top down, but from the valley the cold rows come last.', catches: ['Ends at the first row without frost'] },
    { name: 'Nothing but zeros', in: { temps: [[0, 0, 0], [0, 0, 0]] }, breaks: 'Comparing with <= 0. Six readings are exactly 0, and none of them counts.', catches: ['Counts 0 as frost'] },
    { name: 'A week earlier in each row', in: { temps: [[3, 2, 1, -1], [2, 1, -1, -1], [1, -1, -2, -3]] }, breaks: 'A border that only moves to the right. It has to go one week to the left in every row.', catches: ['Moves the border the wrong way', 'Takes the grid for one sorted list'] },
    { name: 'One week only', in: { temps: [[8], [2], [-3], [-3]] }, breaks: 'Mixing up rows and columns. There are four thermometers and one week.', catches: ['Ends at the first row without frost'] },
    { name: 'Warmest and coldest', in: { temps: [[100, 100, -100], [100, 0, -100]] }, breaks: 'Guessing from the numbers how wide the frost is. Both rows have a single reading below 0.', catches: ['Counts 0 as frost'] },
    { name: 'Largest size, by chance', size: 1000, make: 'random', breaks: 'Reading the rows one behind the other as if they were one sorted list. Each row ends colder than the next one begins.', catches: ['Takes the grid for one sorted list', 'Moves the border the wrong way'] },
    { name: 'Largest size, frost everywhere', size: 1000, make: (r, n) => { const own = falling(r.ints(n, -60, -1)); return { temps: range(0, n).map((i) => own.map((x) => x - Math.floor(i / 25))) } }, want: ({ temps }) => temps.length * temps[0].length, breaks: 'A border that stops at the first week instead of going in front of it. All million readings are below 0.' },
    { name: 'Largest size, a border like a staircase', size: 1000, make: 'worst', want: ({ temps }) => (temps.length * (temps.length + 1)) / 2, breaks: 'Keeping the border of the first row for all others. It moves by one week in each of the 1,000 rows.', catches: ['Moves the border the wrong way', 'Takes the grid for one sorted list'] },
  ],
  random(r, n) {
    if (n > 8) { const row = falling(r.ints(n, -50, 50)), own = falling(r.ints(n, -50, 50)); return { temps: own.map((x) => row.map((y) => x + y)) } }
    const rows = n ?? r.int(1, 5), cols = n ?? r.int(1, 6), temps = [], begin = r.int(-1, 9)
    for (let y = 0; y < rows; y++) { temps.push([]); for (let x = 0; x < cols; x++) temps[y].push(Math.min(temps[y - 1]?.[x] ?? begin, temps[y][x - 1] ?? begin) - r.int(0, 2)) }
    return { temps }
  },
  worst: (n) => ({ temps: range(0, n).map((r) => range(0, n).map((c) => (c < n - 1 - r ? 1 : -1))) }),
  approaches: [{ code: { js: `
function countFrost(temps) {
  const cols = temps[0].length;
  let warm = cols, count = 0;                    //@ begin
  for (const row of temps) {
    while (warm > 0 && row[warm - 1] < 0) {      //@ back
      warm--;                                    //@ back
    }
    count += cols - warm;                        //@ add
  }
  return count;                                  //@ done
}
` } }],
}
