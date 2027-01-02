// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const around = (heights, [top, left, bottom, right], r, c) => [[r - 1, c], [r, c + 1], [r + 1, c], [r, c - 1]].filter(([u, v]) => u >= top && u <= bottom && v >= left && v <= right)
const isSummit = (heights, area, r, c) => around(heights, area, r, c).every(([u, v]) => heights[u][v] < heights[r][c])
const sizes = (n) => [Math.min(1000, Math.max(1, n / 20 | 0)), Math.min(200, Math.max(1, Math.ceil(n / 100)))]
const hills = (r, rows, cols, top) => range(0, rows).map((y) => range(0, cols).map((x) => 2 * r.int(0, top) + ((x + y) % 2)))
const wide = (r, n, rows, cols, off = 50, side = 0) => range(0, n).map(() => {
  const top = r.int(0, Math.min(off, rows - 1 >> 1)), left = r.int(0, Math.min(side, cols - 1 >> 1))
  return [top, left, rows - 1 - r.int(0, Math.min(off, rows - 1 >> 1)), cols - 1 - r.int(0, Math.min(side, cols - 1 >> 1))]
})
function anyArea(r, rows, cols) {
  const [top, bottom] = [r.int(0, rows - 1), r.int(0, rows - 1)].sort((a, b) => a - b), [left, right] = [r.int(0, cols - 1), r.int(0, cols - 1)].sort((a, b) => a - b)
  return [top, left, bottom, right]
}
function map(heights, [top, left, bottom, right], tone = {}) {
  const gone = heights.flatMap((row, r) => row.flatMap((_, c) => (r < top || r > bottom || c < left || c > right ? [[r, c]] : [])))
  return { rows: heights, top: range(0, heights[0].length), left: range(0, heights.length), tone: { gone, ...tone } }
}
export default {
  level: 'hard',
  sections: ['matrices'],
  call: {
    name: 'findSummits',
    takes: {
      heights: { type: 'int[][]', label: 'Heights, row by row', min: 0, max: 1000000, least: 1, upTo: 1000, most: 6 },
      areas: { type: 'int[][]', label: 'Areas: top, left, bottom, right', min: 0, max: 999, least: 1, upTo: 20000, most: 3 },
    },
    gives: 'int[][]',
    valid({ heights, areas }) {
      const rows = heights.length, cols = heights[0].length
      if (!cols || heights.some((row) => row.length !== cols)) return 'Heights: all rows need the same number of squares, at least one.'
      if (cols > 200) return 'Heights: at most 200 squares in a row.'
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (heights[r][c] === heights[r + 1]?.[c] || (c + 1 < cols && heights[r][c] === heights[r][c + 1])) return `Heights: the square in row ${r}, column ${c} is as high as a neighbour. That is not allowed.`
      for (const a of areas) {
        if (a.length !== 4) return 'Areas: each one needs four numbers, top, left, bottom and right.'
        if (a[2] >= rows || a[3] >= cols) return `Areas: [${a.join(', ')}] ends outside of the park.`
        if (a[0] > a[2] || a[1] > a[3]) return `Areas: [${a.join(', ')}] ends before it begins.`
      }
    },
  },
  same: (got, want, { heights, areas }) => Array.isArray(got) && got.length === areas.length && areas.every((area, i) => {
    const p = got[i]
    if (!Array.isArray(p) || p.length !== 2 || !p.every(Number.isInteger)) return false
    return p[0] >= area[0] && p[0] <= area[2] && p[1] >= area[1] && p[1] <= area[3] && isSummit(heights, area, p[0], p[1])
  }),
  examples: [
    { in: { heights: [[0, 15, 24, 23, 28], [5, 8, 29, 44, 35], [18, 39, 2, 31, 20], [49, 42, 17, 16, 47], [34, 33, 32, 13, 4], [9, 38, 7, 22, 25]], areas: [[0, 0, 5, 4], [2, 1, 5, 3]] }, out: [[3, 0], [3, 1]], why: 'The first area is the whole park. The 49 in row 3 is higher than 18, 42 and 34 around it, and the 44 in row 1 would be right as well. In the second area the 42 is a summit, because the 49 beside it lies outside.' },
    { in: { heights: [[6, 3, 8]], areas: [[0, 0, 0, 1], [0, 1, 0, 1], [0, 0, 0, 2]] }, out: [[0, 0], [0, 1], [0, 2]], why: 'The second area is a single square, and that is always a summit. In the third one both ends are right.' },
    { in: { heights: [[2, 5], [7, 4], [6, 9]], areas: [[0, 0, 2, 1]] }, out: [[0, 1]], why: 'The 5 is higher than 2 and 4. The 7 and the 9 are summits too.' },
  ],
  hidden: [
    { name: 'A single square', in: { heights: [[17]], areas: [[0, 0, 0, 0]] }, breaks: 'Looking at a row below that does not exist. One square without neighbours is a summit.' },
    { name: 'A single row', in: { heights: [[4, 9, 6, 11, 3, 7]], areas: [[0, 2, 0, 5], [0, 4, 0, 5], [0, 0, 0, 1]] }, breaks: 'Counting columns from the beginning of the area. The 11 stands in column 3 of the park.', catches: ['Counts from the corner of the area'] },
    { name: 'A single column', in: { heights: [[5], [8], [2], [9], [12], [1]], areas: [[0, 0, 5, 0], [2, 0, 3, 0], [5, 0, 5, 0]] }, breaks: 'Going on below the area. In the second one the 9 is the summit, and the 12 under it does not count.', catches: ['Climbs over the border of the area', 'Counts from the corner of the area'] },
    { name: 'The ridge turns away', in: { heights: [[12, 11, 20, 3], [1, 14, 5, 18], [4, 15, 0, 9], [21, 2, 13, 6]], areas: [[0, 0, 3, 3]] }, breaks: 'Cutting off rows and columns with one look. What goes up to the right may turn upwards there, into the part that has just been cut off.', catches: ['Halves rows and columns at once'] },
    { name: 'A low peak in the row', in: { heights: [[18, 9, 10, 11], [5, 4, 1, 14]], areas: [[0, 0, 1, 3]] }, breaks: 'Going down from any peak of the row. The 11 leads to the 14, but the lower row has a second peak, and above that one there is the 18.', catches: ['Takes any peak of the middle row'] },
    { name: 'Another low peak', in: { heights: [[26, 25, 24], [23, 0, 5], [22, 21, 20]], areas: [[0, 0, 2, 2]] }, breaks: 'Losing what is known about the row that was cut off. Only its highest square says something about all others.' },
    { name: 'Two equal heights in one row', in: { heights: [[9, 2, 9], [4, 1, 12], [7, 3, 6]], areas: [[0, 0, 1, 2], [0, 0, 2, 2], [0, 1, 1, 2]] }, breaks: 'Checking one of the two nines and returning the other. Below the second one there is a 12.' },
    { name: 'Higher ground behind every border', in: { heights: [[90, 80, 70, 80, 90], [80, 11, 24, 15, 80], [70, 22, 13, 26, 70], [80, 17, 28, 19, 80], [90, 80, 70, 80, 90]], areas: [[1, 1, 3, 3], [2, 2, 2, 2], [1, 1, 1, 3]] }, breaks: 'Comparing with squares of others. Around these areas everything is higher.', catches: ['Searches the whole width of the park', 'Climbs over the border of the area', 'Counts from the corner of the area'] },
    { name: 'Lowest and highest heights', in: { heights: [[0, 1000000, 0], [1000000, 0, 999999]], areas: [[0, 0, 1, 2], [0, 2, 1, 2], [0, 0, 0, 0]] }, breaks: 'Beginning the search for the highest square with a 0 or a place that belongs to no area.' },
    { name: 'Many small areas', size: 20000, make(r, n) { const [rows, cols] = sizes(n); return { heights: hills(r, rows, cols, 30), areas: range(0, n).map(() => { const top = r.int(0, rows - 1), left = r.int(0, cols - 1); return [top, left, Math.min(rows - 1, top + r.int(0, 3)), Math.min(cols - 1, left + r.int(0, 3))] }) } }, breaks: 'Going over the border. Nearly every area here has a higher square right beside it.', catches: ['Searches the whole width of the park', 'Climbs over the border of the area', 'Counts from the corner of the area'] },
    { name: 'Largest size, by chance', size: 20000, make(r, n) { const [rows, cols] = sizes(n); return { heights: hills(r, rows, cols, 499999), areas: wide(r, n, rows, cols, 20, 5) } }, breaks: 'Looking at all squares of every area. That makes almost 4 billion.', catches: ['highest-of-all'] },
    { name: 'Largest size, one long winding path', size: 20000, make: 'worst', breaks: 'Climbing uphill step by step. The path winds through the whole park, and each walk takes up to 100,000 steps.', catches: ['highest-of-all', 'climb-uphill'] },
    { name: 'Largest size, one big mountain', size: 20000, make(r, n) { const [rows, cols] = sizes(n); return { heights: range(0, rows).map((y) => range(0, cols).map((x) => 900000 - 700 * Math.abs(y - (rows >> 1)) - 3 * Math.abs(x - (cols >> 1)))), areas: wide(r, n, rows, cols, 20, 5) } }, breaks: 'Walking from a corner to the top for each group, nearly 600 steps every time.', catches: ['highest-of-all'], near: ['climb-uphill: python'] },
    { name: 'A large park, areas of all sizes', size: 20000, make(r, n) { const [rows, cols] = sizes(n); return { heights: hills(r, rows, cols, 499999), areas: range(0, Math.max(1, n >> 2)).map(() => anyArea(r, rows, cols)) } }, breaks: 'Mixing up the numbers of an area. Here none of the four borders is the same for all.', near: ['highest-of-all: python'] },
  ],
  random(r, n) {
    if (n > 8) { const [rows, cols] = sizes(n); return { heights: hills(r, rows, cols, 499999), areas: range(0, n).map(() => anyArea(r, rows, cols)) } }
    const rows = r.int(1, 6), cols = r.int(1, 6)
    return { heights: hills(r, rows, cols, r.pick([2, 9, 25])), areas: range(0, n ?? r.int(1, 3)).map(() => anyArea(r, rows, cols)) }
  },
  worst(n) {
    const [rows, cols] = sizes(n), heights = range(0, rows).map((y) => range(0, cols).map((x) => (x + y) % 2))
    let far = 0
    for (let y = 0; y < rows; y++) {
      const right = y % 4 === 0, row = range(0, cols).map((i) => (right ? i : cols - 1 - i))
      for (const x of y % 2 ? [y % 4 === 1 ? cols - 1 : 0] : row) heights[y][x] = 100 + 9 * far++
    }
    return { heights, areas: range(0, n).map((i) => [Math.min(i % 40, rows - 1 >> 1), 0, rows - 1 - Math.min(i % 30, rows - 1 >> 1), cols - 1]) }
  },
  approaches: [{ code: { js: `
function findSummits(heights, areas) {
  const summits = [];
  for (let [top, left, bottom, right] of areas) {     //@ begin
    while (top < bottom) {
      const middle = (top + bottom) >> 1;             //@ look
      const highest = highestIn(heights[middle], left, right);   //@ look
      if (heights[middle + 1][highest] > heights[middle][highest]) top = middle + 1;   //@ down
      else bottom = middle;                           //@ stay
    }
    summits.push([top, highestIn(heights[top], left, right)]);   //@ found
  }
  return summits;                                     //@ done
}

function highestIn(row, left, right) {
  let highest = left;
  for (let c = left + 1; c <= right; c++) if (row[c] > row[highest]) highest = c;
  return highest;
}
` } }],
}
