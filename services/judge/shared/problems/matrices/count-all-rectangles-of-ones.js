// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOD = 1000000007
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const join = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : `${list[0]}`)
const some = (n, one) => (n === 1 ? `1 ${one}` : `${n} ${one}s`)
const stairs = (h) => (h * (h + 1)) / 2
const paint = (rows, cols, whole) => range(0, rows).map((r) => range(0, cols).map((c) => (whole(r, c) ? '1' : '0')).join(''))
const shapeOf = (n) => [Math.max(1, Math.min(300, n >> 2)), n]
const allOfThem = ({ photo }) => {
  const r = photo.length, c = photo[0].length, sizes = (n) => (BigInt(n) * BigInt(n + 1) * BigInt(n + 2)) / 6n
  return [stairs(r) * stairs(c), Number((sizes(r) * sizes(c)) % BigInt(MOD))]
}
export default {
  level: 'very hard',
  sections: ['stacks-and-queues', 'dp-grids'],
  call: {
    name: 'allCrops',
    takes: { photo: { type: 'string[]', label: 'Rows of the photo', least: 1, upTo: 300, most: 5 } },
    gives: 'long[]',
    valid({ photo }) {
      const cols = photo[0].length
      if (!cols || photo.some((row) => row.length !== cols)) return 'Photo: all rows need the same number of dots, at least one.'
      if (cols > 5000) return 'Photo: at most 5,000 dots in a row.'
      if (photo.some((row) => /[^01]/.test(row))) return 'Photo: use 1 for a good dot and 0 for a broken one.'
    },
  },
  examples: [
    { in: { photo: ['00110', '10111', '11111'] }, out: [38, 92], why: 'Sorted by their lower edge: 3 files end in row 0, 10 in row 1 and 25 in row 2. Together they hold 92 dots.' },
    { in: { photo: ['11', '01'] }, out: [5, 7], why: 'Three single dots, one pair side by side and one pair upright: 3 + 2 + 2 = 7 dots.' },
    { in: { photo: ['10110'] }, out: [4, 5], why: 'Three single dots and the pair in the middle. The broken dot keeps the first one apart from it.' },
  ],
  hidden: [
    { name: 'A single good dot', in: { photo: ['1'] }, breaks: 'Measuring the width as the distance between two columns. From column 0 to itself that is 0, but there is one file with one dot.' },
    { name: 'A single broken dot', in: { photo: ['0'] }, breaks: 'Starting with at least one file. Here is nothing to save, so both numbers are 0.' },
    { name: 'A gap in one row', in: { photo: ['1101'] }, breaks: 'Passing over a broken dot without clearing the stack. Then the last dot is joined to the first two across the gap.', catches: ['Passes over a broken dot and keeps the stack'] },
    { name: 'One column, one gap', in: { photo: ['1', '1', '0', '1'] }, breaks: 'Counting only the highest file of each width. In row 1 the height is 2, but a file with one dot ends there as well.', catches: ['Adds only the highest file of each width'] },
    { name: 'The skyline falls', in: { photo: ['100', '110', '111'] }, breaks: 'Starting anew when a column is lower than the one before. A flat file still reaches back over the higher columns.', catches: ['Starts anew when the heights fall'] },
    { name: 'One step up', in: { photo: ['0011', '1111'] }, breaks: 'Carrying the dots over as they are. The flat files of row 1 get wider on the way to the last column, and each gains a dot for every column.', catches: ['Forgets that the carried files get wider'] },
    { name: 'A tower in the middle', in: { photo: ['01010', '01110', '11111'] }, breaks: 'Taking the stairs of the neighbour when it is higher. In row 2 the heights are 1, 3, 2, 3, 1, so they rise and fall twice.', catches: ['Starts anew when the heights fall', 'Forgets that the carried files get wider'] },
    { name: 'Forty rows by chance', size: 60, make: (r, n) => ({ photo: paint(Math.max(1, Math.min(n, 40)), n, () => r.chance(0.8)) }), breaks: 'Any step that is right only for single rows or for full rectangles. One dot in five is broken, so stairs of all shapes turn up.', catches: ['Passes over a broken dot and keeps the stack', 'Adds only the highest file of each width', 'Starts anew when the heights fall', 'Forgets that the carried files get wider'] },
    { name: 'Largest size, half is broken', size: 5000, make: 'random', breaks: 'Reaching back over a broken dot. Here every second one is broken, so about 750,000 gaps lie between the files.', catches: ['Passes over a broken dot and keeps the stack', 'Adds only the highest file of each width'] },
    { name: 'Largest size, all good', size: 5000, make: 'worst', want: allOfThem, breaks: 'Walking left from every dot. Nothing stops the walk before the edge, so that makes 3.8 billion looks.', catches: ['walk-left'] },
    { name: 'Largest size, five broken dots', size: 5000, make: (r, n) => { const [rows, cols] = shapeOf(n), broken = new Set(r.list(5, () => r.int(0, rows * cols - 1))); return { photo: paint(rows, cols, (i, j) => !broken.has(i * cols + j)) } }, breaks: 'Letting the sum grow to the end. It has 17 digits here, and a JavaScript number keeps only about 15 to 16 of them.', catches: ['walk-left', 'Takes the remainder only at the end'] },
    { name: 'Largest size, one broken dot', size: 5000, make: (r, n) => { const [rows, cols] = shapeOf(n); return { photo: paint(rows, cols, (i, j) => i !== rows >> 1 || j !== cols >> 1) } }, breaks: 'Adding up first and dividing at the end. The sum passes 9,007,199,254,740,992, and from there on a JavaScript number leaves out single dots.', catches: ['walk-left', 'Takes the remainder only at the end'] },
    { name: 'Largest size, a long slope', size: 5000, make: (r, n) => { const [rows, cols] = shapeOf(n); return { photo: paint(rows, cols, (i, j) => rows - 1 - i <= j) } }, breaks: 'Walking down the stairs for every dot. Near the lower edge they have 300 steps, each one dot high.', catches: ['walk-left', 'Takes the remainder only at the end'] },
  ],
  random(r, n) {
    if (n) { const [rows, cols] = shapeOf(n); return { photo: paint(rows, cols, () => r.chance(0.5)) } }
    const share = r.pick([0.5, 0.7, 0.9])
    return { photo: paint(r.int(1, 4), r.int(1, 5), () => r.chance(share)) }
  },
  worst: (n) => ({ photo: paint(...shapeOf(n), () => true) }),
  approaches: [{ code: { js: `
function allCrops(photo) {
  const cols = photo[0].length, size = cols + 1;
  const height = new Array(size).fill(0);                //@ begin
  height[0] = -1;                                        //@ begin
  const files = new Array(size).fill(0);                 //@ begin
  const tall = new Array(size).fill(0), dots = new Array(size).fill(0);  //@ begin
  let count = 0, total = 0;                              //@ begin
  for (const row of photo) {
    const stack = [0];
    for (let c = 1; c <= cols; c++) {
      const h = row[c - 1] === '1' ? height[c] + 1 : 0;  //@ heights
      height[c] = h;                                     //@ heights
      while (height[stack[stack.length - 1]] >= h) stack.pop();          //@ drop
      const p = stack[stack.length - 1];                 //@ lower
      const wide = c - p, layers = (h * (h + 1)) / 2;    //@ lower
      files[c] = files[p] + wide * h;                    //@ carry
      tall[c] = tall[p] + wide * layers;                 //@ carry
      dots[c] = dots[p] + wide * tall[p] + layers * ((wide * (wide + 1)) / 2);   //@ carry
      stack.push(c);
      count += files[c];                                 //@ add
      total = (total + dots[c]) % 1000000007;            //@ add
    }
  }
  return [count, total];                                 //@ end
}
` } }],
}
