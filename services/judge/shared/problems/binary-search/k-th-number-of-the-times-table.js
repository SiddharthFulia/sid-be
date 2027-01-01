// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['numbers', 'matrices'],
  call: {
    name: 'cardNumber',
    takes: {
      rows: { type: 'int', label: 'Rows of the table', min: 1, max: 100000, most: 6 },
      cols: { type: 'int', label: 'Columns of the table', min: 1, max: 100000, most: 7 },
      k: { type: 'long', label: 'Card asked for', min: 1, max: 10000000000, most: 42 },
    },
    gives: 'long',
    valid: ({ rows, cols, k }) => (k > rows * cols ? 'The table does not have so many cards.' : undefined),
  },
  examples: [
    { in: { rows: 4, cols: 5, k: 11 }, out: 6, why: 'The line begins 1, 2, 2, 3, 3, 4, 4, 4, 5, 6, 6, 8. Card 11 is the second of the two sixes.' },
    { in: { rows: 3, cols: 6, k: 12 }, out: 8, why: 'Cards 9, 10 and 11 are sixes: 1 · 6, 2 · 3 and 3 · 2. There is no 7 in this table, so an 8 comes next.' },
    { in: { rows: 5, cols: 1, k: 3 }, out: 3, why: 'With a single column the cards are 1 to 5, and each comes once.' },
  ],
  hidden: [
    { name: 'A single card', in: { rows: 1, cols: 1, k: 1 }, breaks: 'A search that begins with two different ends. Here 1 is the first number and the last.' },
    { name: 'The last card', in: { rows: 7, cols: 9, k: 63 }, breaks: 'A top end that is too low. Card 63 has the largest number of all, 7 · 9.' },
    { name: 'One column', in: { rows: 9, cols: 1, k: 4 }, breaks: 'Counting a row further than it goes. Each row has one number only, so 4 divided by 1 must not count four.', catches: ['Forgets that a row ends'] },
    { name: 'Six times twelve', in: { rows: 12, cols: 12, k: 72 }, breaks: 'Counting equal numbers once. 12 stands in this table six times, and every one of them is a card.', catches: ['Counts equal numbers once', 'Reads the table row by row'] },
    { name: 'Before a gap', in: { rows: 5, cols: 6, k: 21 }, breaks: 'Going on to the largest number that has 21 cards at or below it. That would be 14, but neither 13 nor 14 is on a card.', catches: ['Takes the largest number with so many cards'] },
    { name: 'The card after the sixes', in: { rows: 6, cols: 4, k: 14 }, breaks: 'Stopping one card too early. Card 13 is a 6, card 14 is an 8, and no 7 lies between them.', catches: ['Counts only what is below the guess'] },
    { name: 'A low and wide table', size: 100000, make: (r, n) => ({ rows: 3, cols: n, k: n }), breaks: 'Going as far as three times the width in the first row. It ends at 100,000 already.' },
    { name: 'A high and narrow table', size: 100000, make: (r, n) => ({ rows: n, cols: 2, k: n + (n >> 1) }), want: ({ rows, k }) => { let lo = 1, hi = 2 * rows; while (lo < hi) { const x = Math.floor((lo + hi) / 2); if (Math.min(x, rows) + Math.floor(x / 2) >= k) hi = x; else lo = x + 1 } return lo }, breaks: 'Dividing by the row, but allowing more than two numbers in it. Almost every row is cut off at its end.', catches: ['Forgets that a row ends'] },
    { name: 'Largest size, card in the middle', size: 100000, make: (r, n) => ({ rows: n, cols: n, k: Math.ceil((n * n) / 2) }), breaks: 'Taking 5 billion cards one by one from the fronts of the rows.', catches: ['fronts', 'Keeps the largest number in 32 bits'] },
    { name: 'Largest size, the last card', size: 100000, make: (r, n) => ({ rows: n, cols: n, k: n * n }), want: ({ rows, cols }) => rows * cols, breaks: 'Keeping the numbers in 32 bits. The last card has the number 10 billion.', catches: ['fronts', 'Keeps the largest number in 32 bits'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => ({ rows: n - r.int(0, n >> 4), cols: n - r.int(0, n >> 4), k: Math.ceil(n * (n - (n >> 2)) * 0.9) }), breaks: 'A table that is not square. Mixing up rows and columns in one place is enough to be wrong.', catches: ['fronts', 'Reads the table row by row'] },
  ],
  random(r, n) {
    const rows = n ?? r.int(1, 6), cols = n ?? r.int(1, 7)
    return { rows, cols, k: r.int(1, rows * cols) }
  },
  approaches: [{ code: { js: `
function cardNumber(rows, cols, k) {
  let lo = 1, hi = rows * cols;                      //@ begin
  while (lo < hi) {
    const guess = Math.floor((lo + hi) / 2);         //@ guess
    let count = 0;
    for (let row = 1; row <= rows; row++) {
      count += Math.min(cols, Math.floor(guess / row));   //@ count
    }
    if (count >= k) hi = guess;                      //@ down
    else lo = guess + 1;                             //@ up
  }
  return lo;                                         //@ done
}
` } }],
}
