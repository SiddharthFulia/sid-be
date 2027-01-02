// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const some = (n, one) => (n === 1 ? `1 ${one}` : `${n} ${one}s`)
const dig = (rows, cols, letter) => range(0, rows).map((r) => range(0, cols).map((c) => letter(r, c)).join(''))
const many = (n) => [Math.min(60, n), n]
export default {
  level: 'hard',
  sections: ['two-pointers', 'sliding-window'],
  call: {
    name: 'smallestDig',
    takes: {
      field: { type: 'string[]', label: 'Rows of the field', least: 1, upTo: 60, most: 6 },
      k: { type: 'int', label: 'Finds wanted', min: 1, max: 240000 },
    },
    gives: 'int',
    valid({ field }) {
      const cols = field[0].length
      if (!cols || field.some((row) => row.length !== cols)) return 'Field: all rows need the same number of squares, at least one.'
      if (cols > 4000) return 'Field: at most 4,000 squares in a row.'
      if (field.some((row) => /[^01]/.test(row))) return 'Field: use 1 for a find and 0 for nothing.'
    },
  },
  examples: [
    { in: { field: ['010011', '010101', '010101', '000011'], k: 5 }, out: 9, why: 'Rows 0 to 2, columns 1 to 3: three rows, three columns and 1 + 2 + 2 finds. Columns 4 and 5 over all four rows would be only 8 squares, but they hold 6 finds.' },
    { in: { field: ['11', '11'], k: 3 }, out: 0, why: 'One square holds 1 find, two hold 2, and all four hold 4. No rectangle has exactly 3.' },
    { in: { field: ['0100100'], k: 2 }, out: 4, why: 'From the first find to the second there are four squares. The empty ones at both ends stay out.' },
  ],
  hidden: [
    { name: 'One square, one find', in: { field: ['1'], k: 1 }, breaks: 'Taking last minus first for the length of a side. From column 0 to column 0 that is 0, but the square counts.' },
    { name: 'Nothing in the ground', in: { field: ['0'], k: 1 }, breaks: 'Starting with the whole field as the best answer so far. Nothing is found, and 1 is returned in place of 0.', catches: ['Returns the whole field when nothing fits'] },
    { name: 'A find far from the edge', in: { field: ['00010'], k: 1 }, breaks: 'Moving the left edge only when there are too many finds. Here there never are, and three empty squares stay inside.', catches: ['Keeps empty columns at the left edge'] },
    { name: 'One column, a gap in it', in: { field: ['1', '0', '1', '1'], k: 2 }, breaks: 'Searching only along the rows. The best place for the two finds is upright, in rows 2 and 3.' },
    { name: 'Full, but five cannot be', in: { field: ['111', '111'], k: 5 }, breaks: 'Accepting five or more. Full rectangles hold 1, 2, 3, 4 or 6 finds here, and 6 is no answer.', catches: ['Accepts more finds than wanted', 'Returns the whole field when nothing fits'] },
    { name: 'More wanted than there is', in: { field: ['0110', '1000'], k: 4 }, breaks: 'Returning the size of the field because no rectangle was found. Three finds are all there is, so the answer is 0.', catches: ['Returns the whole field when nothing fits'] },
    { name: 'Too many at one blow', in: { field: ['0010', '0110', '0011', '0010'], k: 4 }, breaks: 'Taking away one column when the window is too full. Column 2 brings 4 finds at once, column 0 is empty, so column 1 has to go as well.', catches: ['Takes away one column at most'] },
    { name: 'Pairs, and one find alone', in: { field: ['11000', '11000', '11000', '11001'], k: 7 }, breaks: 'Being content with 8 finds on 8 squares. Exactly 7 need the single find on the right, and that takes 15 squares.', catches: ['Accepts more finds than wanted'] },
    { name: 'Closer together at the end', in: { field: ['10010110'], k: 2 }, breaks: 'Going on to the next rows after the first window that fits. It needs 4 squares, and the last two finds lie side by side.', catches: ['Stops at the first window that fits'] },
    { name: 'Two finds, one below the other', in: { field: ['1000101', '0000001'], k: 2 }, breaks: 'Taking the first window of each strip. It has 5 squares, but the last column alone holds both finds on 2.', catches: ['Stops at the first window that fits', 'Takes away one column at most'] },
    { name: 'Twenty rows by chance', size: 40, make: (r, n) => ({ field: dig(n >> 1, n, () => (r.chance(0.3) ? '1' : '0')), k: Math.max(1, n >> 2) }), breaks: 'Measuring before the empty columns are gone. A single row of this field is empty at about 7 of 10 places.', catches: ['Keeps empty columns at the left edge'] },
    { name: 'Largest size, by chance', size: 4000, make: 'random', breaks: 'Starting anew at each column. For one strip of rows that is a walk of up to 4,000 columns, 4,000 times.', catches: ['every-first-column', 'Stops at the first window that fits', 'Takes away one column at most'] },
    { name: 'Largest size, two finds', size: 4000, make: (r, n) => { const [rows, cols] = many(n); return { field: dig(rows, cols, (i, j) => ((!i && !j) || (i === rows - 1 && j === cols - 1) ? '1' : '0')), k: 2 } }, want: ({ field }) => field.length * field[0].length, breaks: 'Walking over empty land again and again. The finds lie in two corners, and nothing in between ends a walk early.', catches: ['every-first-column'] },
    { name: 'Largest size, one square less', size: 4000, make: (r, n) => { const [rows, cols] = many(n); return { field: dig(rows, cols, () => '1'), k: rows * cols - 1 } }, want: () => 0, breaks: 'Accepting a find too many. The field is full, 239,999 are wanted, and only the whole of it with 240,000 comes close.', catches: ['every-first-column', 'Accepts more finds than wanted', 'Returns the whole field when nothing fits'] },
    { name: 'Largest size, all of it', size: 4000, make: (r, n) => { const [rows, cols] = many(n); return { field: dig(rows, cols, () => '1'), k: rows * cols } }, want: ({ k }) => k, breaks: 'Looking only at strips with fewer than 60 rows, or at windows that leave out a column. Only the whole field holds all 240,000.', catches: ['every-first-column'] },
  ],
  random(r, n) {
    if (n) { const [rows, cols] = many(n); return { field: dig(rows, cols, () => (r.chance(0.5) ? '1' : '0')), k: Math.max(1, (rows * cols) >> 2) } }
    const share = r.pick([0.25, 0.5, 0.75])
    return { field: dig(r.int(1, 4), r.int(1, 6), () => (r.chance(share) ? '1' : '0')), k: r.int(1, 6) }
  },
  worst: (n) => { const [rows, cols] = many(n); return { field: dig(rows, cols, (i, j) => ((i * 7 + j * 11) % 5 ? '0' : '1')), k: Math.max(1, (rows * cols) >> 3) } },
  approaches: [{ code: { js: `
function smallestDig(field, k) {
  const rows = field.length, cols = field[0].length;
  let best = 0;                                          //@ begin
  for (let top = 0; top < rows; top++) {
    const finds = new Array(cols).fill(0);               //@ new
    for (let bottom = top; bottom < rows; bottom++) {
      let left = 0, total = 0;
      for (let right = 0; right < cols; right++) {
        finds[right] += field[bottom][right] === '1' ? 1 : 0;        //@ press
        total += finds[right];                           //@ grow
        while (total > k) total -= finds[left++];        //@ full
        if (total === k) {
          while (finds[left] === 0) left++;              //@ empty
          const area = (bottom - top + 1) * (right - left + 1);      //@ area
          if (best === 0 || area < best) best = area;    //@ best
        }
      }
    }
  }
  return best;                                           //@ end
}
` } }],
}
