// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['matrices'],
  call: {
    name: 'placeOnSheet',
    takes: {
      sheet: { type: 'int[][]', label: 'Minutes on the sheet', min: 0, max: 1000000, least: 1, upTo: 300, most: 4 },
      minute: { type: 'int', label: 'Minute', min: 0, max: 1000000 },
    },
    gives: 'int[]',
    valid({ sheet }) {
      const cols = sheet[0].length, film = sheet.flat()
      if (!cols || sheet.some((r) => r.length !== cols)) return 'Minutes on the sheet: all rows need the same number of photos, at least one.'
      if (cols > 300) return 'Minutes on the sheet: at most 300 photos in a row.'
      if (film.some((x, i) => i && film[i - 1] >= x)) return 'Minutes on the sheet: read row after row, each minute has to be higher than the one before.'
    },
  },
  examples: [
    { in: { sheet: [[4, 9, 12, 17, 23], [26, 31, 38, 40, 45], [52, 58, 63, 71, 76]], minute: 52 }, out: [2, 0], why: 'The photo of minute 52 is the first one in the third row. Rows and columns are counted from 0.' },
    { in: { sheet: [[3, 8], [11, 15], [20, 24], [30, 33]], minute: 17 }, out: [-1, -1], why: 'One photo was taken at minute 15 and the next one at 20. There is none for 17.' },
    { in: { sheet: [[6, 10, 19]], minute: 19 }, out: [0, 2], why: 'A single row is fine too. The last photo is the right one.' },
  ],
  hidden: [
    { name: 'One photo, the right one', in: { sheet: [[7]], minute: 7 }, breaks: 'Code that stops when a single place is left, without looking at it.', catches: ['Stops when a single place is left, without looking at it'] },
    { name: 'One photo, another minute', in: { sheet: [[7]], minute: 8 }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'A single column', in: { sheet: [[2], [5], [9], [14], [20]], minute: 14 }, breaks: 'Code that skips the row that begins with exactly this number.', catches: ['Divides by the number of rows instead of the columns', 'Skips the row that begins with exactly this number'] },
    { name: 'The very first photo', in: { sheet: [[1, 4, 6, 9], [12, 13, 18, 21]], minute: 1 }, breaks: 'Code that stops when a single place is left, without looking at it.', catches: ['Stops when a single place is left, without looking at it'] },
    { name: 'The very last photo', in: { sheet: [[1, 4, 6, 9], [12, 13, 18, 21]], minute: 21 }, breaks: 'Code that divides by the number of rows instead of the columns.', catches: ['Divides by the number of rows instead of the columns', 'Stops when a single place is left, without looking at it'] },
    { name: 'At the end of a row', in: { sheet: [[1, 4, 6], [8, 13, 18], [22, 25, 29], [31, 36, 40]], minute: 18 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Between the end of a row and the next', in: { sheet: [[5, 6, 7, 8, 9], [15, 16, 17, 18, 19]], minute: 12 }, breaks: 'Code that divides by the number of rows instead of the columns.', catches: ['Divides by the number of rows instead of the columns'] },
    { name: 'Before the first photo', in: { sheet: [[10, 20], [30, 40], [50, 60]], minute: 3 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'After the last photo', in: { sheet: [[10, 20], [30, 40], [50, 60]], minute: 61 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Smallest and largest number', in: { sheet: [[0], [1000000]], minute: 1000000 }, breaks: 'Code that skips the row that begins with exactly this number, or that divides by the number of rows instead of the columns.', catches: ['Divides by the number of rows instead of the columns', 'Skips the row that begins with exactly this number', 'Stops when a single place is left, without looking at it'] },
    { name: 'Minute 0 is on the sheet', in: { sheet: [[0, 4], [7, 9]], minute: 0 }, breaks: 'Code that takes the 0 it has found for “nothing found”.', catches: ['Stops when a single place is left, without looking at it'] },
    { name: 'Random, size 300', size: 300, make: 'random', breaks: 'Code that does much more than it has to. This is the largest size there is.' },
    { name: 'Hardest, size 300', size: 300, make: 'worst', breaks: 'Work that grows faster than it has to, on the input that makes the most of it.' },
  ],
  random(r, n) {
    const rows = n ?? r.int(1, 4), cols = n ?? r.int(1, 5), sheet = []
    let x = r.int(0, 4)
    for (let y = 0; y < rows; y++) sheet.push(range(0, cols).map(() => { const now = x; x += r.int(1, n ? 11 : 4); return now }))
    return { sheet, minute: r.chance(0.7) ? r.pick(r.pick(sheet)) : r.int(0, x) }
  },
  worst: (n) => ({ sheet: range(0, n).map((r) => range(0, n).map((c) => 2 * (r * n + c))), minute: 2 * n * n - 1 }),
  approaches: [{ code: { js: `
function placeOnSheet(sheet, minute) {
  const cols = sheet[0].length;               //@ begin
  let lo = 0, hi = sheet.length * cols - 1;   //@ begin
  while (lo <= hi) {
    const place = (lo + hi) >> 1;             //@ fold
    const r = Math.floor(place / cols), c = place % cols;   //@ fold
    if (sheet[r][c] === minute) return [r, c];   //@ found
    if (sheet[r][c] < minute) lo = place + 1;   //@ later
    else hi = place - 1;                      //@ earlier
  }
  return [-1, -1];                            //@ none
}
` } }],
}
