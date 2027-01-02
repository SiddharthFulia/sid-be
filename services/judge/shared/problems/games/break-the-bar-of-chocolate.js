// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const known = ({ rows, columns, people }) => Number((BigInt(rows) * BigInt(columns) - 2n) % BigInt(people)) + 1
export default {
  level: 'easy',
  sections: ['numbers'],
  call: {
    name: 'lastBreaker',
    takes: {
      rows: { type: 'int', label: 'Rows of squares', min: 1, max: 1000000000, most: 4 },
      columns: { type: 'int', label: 'Columns of squares', min: 1, max: 1000000000, most: 4 },
      people: { type: 'int', label: 'People', min: 2, max: 1000, most: 9 },
    },
    gives: 'int',
  },
  examples: [
    { in: { rows: 2, columns: 3, people: 3 }, out: 2, why: 'It takes 5 breaks until only single squares are left. They are made by the persons 1, 2, 3, 1 and 2.' },
    { in: { rows: 3, columns: 3, people: 4 }, out: 4, why: 'Here it takes 8 breaks. Everybody makes two of them, and person 4 makes the last one.' },
    { in: { rows: 1, columns: 1, people: 2 }, out: 0, why: 'The bar is a single square. There is nothing to break.' },
  ],
  hidden: [
    { name: 'One square and five people', in: { rows: 1, columns: 1, people: 5 }, breaks: 'Handing the sticker to somebody although nobody can break anything.', catches: ['Forgets the bar that is a single square'] },
    { name: 'A single break', in: { rows: 1, columns: 2, people: 5 }, breaks: 'Counting the squares instead of the breaks. There are two squares, but person 1 makes the only break.', catches: ['Counts the squares'] },
    { name: 'The last one in the circle', in: { rows: 1, columns: 4, people: 3 }, breaks: 'A remainder of 0 given back as it is. After 3 breaks by 3 people it means person 3, not nobody.', catches: ['Gives back the remainder as it is'] },
    { name: 'A square bar', in: { rows: 4, columns: 4, people: 4 }, breaks: 'Counting the lines of the bar. A line that runs through several pieces has to be broken in each of them.', catches: ['Counts the lines between the squares'] },
    { name: 'More people than breaks', in: { rows: 2, columns: 2, people: 1000 }, breaks: 'Counting lines once more. There are 2, but the second one needs two breaks, so person 3 makes the last one.', catches: ['Counts the lines between the squares', 'Counts the squares'] },
    { name: 'A large bar', size: 700, make: (r, n) => ({ rows: n, columns: n >> 1, people: 6 }), breaks: 'Counting the squares instead of the breaks, this time with nearly a quarter of a million of them.', catches: ['Counts the squares', 'Counts the lines between the squares'] },
    { name: 'A billion by a billion', size: 1000000000, make: (r, n) => ({ rows: n, columns: n, people: 1000 }), want: known, breaks: 'Making the breaks one after the other. No computer gets through a billion times a billion of them.', catches: ['break-it-up', 'Multiplies numbers that get too large'] },
    { name: 'Both sides odd and large', size: 999999999, make: (r, n) => ({ rows: n, columns: n - 2, people: 2 }), want: known, breaks: 'A product that JavaScript rounds, as it is larger than 9 quadrillion. Odd turns into even then, and the other person wins.', catches: ['break-it-up', 'Multiplies numbers that get too large'] },
    { name: 'A very long strip', size: 1000000000, make: (r, n) => ({ rows: 3, columns: n, people: 7 }), want: known, breaks: 'Making three billion breaks one by one, although their number is known before the first.', catches: ['break-it-up'] },
    { name: 'Large and uneven', size: 987654321, make: (r, n) => ({ rows: n, columns: n - 4, people: 997 }), want: known, breaks: 'The product again. It needs 60 binary digits, and numbers in JavaScript are exact only up to 53.', catches: ['break-it-up', 'Multiplies numbers that get too large'] },
  ],
  random: (r, n) => (n ? { rows: n, columns: r.int(1, 4), people: r.int(2, 1000) } : { rows: r.int(1, 4), columns: r.int(1, 4), people: r.int(2, 5) }),
  worst: (n) => ({ rows: 1, columns: n, people: 3 }),
  approaches: [{ code: { js: `
function lastBreaker(rows, columns, people) {
  const breaks = BigInt(rows) * BigInt(columns) - 1n;       //@ breaks
  if (breaks === 0n) return 0;                              //@ none
  return Number((breaks - 1n) % BigInt(people)) + 1;        //@ last
}
` } }],
}
