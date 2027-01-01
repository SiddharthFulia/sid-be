// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const need = (rows) => (rows * (rows + 1)) / 2
export default {
  level: 'easy',
  sections: ['numbers'],
  call: {
    name: 'fullRows',
    takes: { pins: { type: 'long', label: 'Number of pins', min: 1, max: 4000000000000000, most: 40 } },
    gives: 'int',
  },
  examples: [
    { in: { pins: 17 }, out: 5, why: '1 + 2 + 3 + 4 + 5 = 15 pins stand in five full rows. The 2 that are left do not fill row 6.' },
    { in: { pins: 10 }, out: 4, why: '1 + 2 + 3 + 4 uses up all pins, and the fourth row is full.' },
    { in: { pins: 2 }, out: 1, why: 'After the first row one pin is left, and the second row needs two.' },
  ],
  hidden: [
    { name: 'One pin', in: { pins: 1 }, breaks: 'Asking for a pin to be left over. One pin is exactly enough for the first row.', catches: ['Leaves out a row that takes the last pin'] },
    { name: 'One pin short', in: { pins: 20 }, breaks: 'Counting the row that was begun. Row 6 needs six pins, and there are only five left for it.', catches: ['Counts the row that was begun', 'Takes the root of twice the pins'] },
    { name: 'No pin left over', in: { pins: 28 }, breaks: 'Comparing with “less than”. Seven rows take 28 pins, all there are, and the seventh is full.', catches: ['Leaves out a row that takes the last pin'] },
    { name: 'A square number of pins', in: { pins: 36 }, breaks: 'Thinking of a square. 36 pins make a square with six rows, but a triangle with eight.', catches: ['Takes the root of the pins'] },
    { name: 'The fourth row is nearly full', in: { pins: 9 }, breaks: 'Rounding the root of 18 and stopping there. It is a little above 4, but four rows take ten pins.', catches: ['Takes the root of twice the pins'] },
    { name: 'One more than 32 bits can hold', in: { pins: 2147483648 }, breaks: 'Keeping the number of pins in 32 bits. There it becomes negative, and not even the first row can be filled.', catches: ['Keeps the pins in 32 bits'] },
    { name: 'A hundred thousand full rows', in: { pins: 5000050000 }, breaks: 'Multiplying rows by rows in 32 bits. 100,000 times 100,001 is 10 billion, and no pin is left over.', catches: ['Keeps the pins in 32 bits', 'Leaves out a row that takes the last pin'] },
    { name: 'Four quadrillion pins', size: 4000000000000000, make: (r, n) => ({ pins: n }), breaks: 'Filling one row after the other. 89,442,718 of them can be filled.', catches: ['row-by-row: python', 'Keeps the pins in 32 bits'] },
    { name: 'Eighty million rows, nothing left', size: 80000000, make: (r, n) => ({ pins: need(n) }), want: ({ pins }) => Math.round(Math.sqrt(2 * pins) - 0.5), breaks: 'A root that is rounded the wrong way at the very edge. Exactly 80 million rows are full.', catches: ['row-by-row: python', 'Leaves out a row that takes the last pin'] },
    { name: 'Eighty million rows, one pin short', size: 80000000, make: (r, n) => ({ pins: need(n) - 1 }), want: ({ pins }) => Math.round(Math.sqrt(2 * pins + 2) - 0.5) - 1, breaks: 'A number of rows that is close enough, but not right. The last row lacks a single pin out of 80 million.', catches: ['row-by-row: python', 'Counts the row that was begun', 'Takes the root of twice the pins'] },
  ],
  random: (r, n = r.int(4, 38)) => ({ pins: r.int(Math.max(1, Math.floor(n / 2)), n) }),
  worst: (n) => ({ pins: n }),
  approaches: [{ code: { js: `
function fullRows(pins) {
  const twice = 2 * pins;                     //@ twice
  const rows = Math.floor(Math.sqrt(twice));  //@ root
  if (rows * (rows + 1) <= twice) return rows;   //@ look fits
  return rows - 1;                            //@ less
}
` } }],
}
