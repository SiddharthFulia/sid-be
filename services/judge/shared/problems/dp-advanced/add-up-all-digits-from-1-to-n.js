// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['numbers'],
  call: {
    name: 'strokesPerBook',
    takes: { books: { type: 'int[]', label: 'Pages in each book', min: 1, max: 1000000, least: 1, upTo: 100000, most: 4 } },
    gives: 'int[]',
  },
  examples: [
    { in: { books: [14, 6, 23] }, out: [60, 21, 114], why: 'The book with 6 pages needs 1 + 2 + 3 + 4 + 5 + 6 = 21 strokes. With 14 pages it is 45 for the pages 1 to 9, then 1 + 2 + 3 + 4 + 5 = 15 for the pages 10 to 14.' },
    { in: { books: [20, 8] }, out: [102, 36], why: 'Page 20 has only 2 strokes, for the 0 needs none.' },
  ],
  hidden: [
    { name: 'A single page', in: { books: [1] }, breaks: 'A table that is made for two pages and more, or a count that begins at page 0 and ends one too early.' },
    { name: 'Ten pages', in: { books: [10] }, breaks: 'Adding page numbers and not digits. Page 10 has one stroke, not ten.', catches: ['Adds up the page numbers'] },
    { name: 'Around a hundred', in: { books: [99, 100, 101] }, breaks: 'Looking only at the last digit, or at the last two. Page 100 has a stroke, and it stands in front.', catches: ['Adds only the last digits'] },
    { name: 'From thick to thin', in: { books: [31, 7, 18] }, breaks: 'Going through the books by size and returning the answers in that order.', catches: ['Answers in order of size'] },
    { name: 'Twice the same book', in: { books: [15, 15, 2] }, breaks: 'Carrying the strokes of one book over into the next. Each book begins at zero.', catches: ['Does not begin anew for the next book'] },
    { name: 'More than 999 pages', in: { books: [1234, 1000] }, breaks: 'Taking a page number apart into hundreds, tens and ones. From page 1,000 on there is one more digit.', catches: ['Stops at the hundreds'] },
    { name: 'Many thin books', size: 2000, make: (r, n) => ({ books: r.ints(n, 1, 300) }), breaks: 'Order and carrying over, in 2,000 books at once.', catches: ['Answers in order of size', 'Does not begin anew for the next book'] },
    { name: 'Most books, all of them thick', size: 100000, make: 'worst', breaks: 'Going through every book from page 1. That is a million pages, 100,000 times.', catches: ['book-by-book', 'Stops at the hundreds'] },
    { name: 'Most books, by chance', size: 100000, make: (r, n) => ({ books: r.ints(n, 1, 1000000) }), breaks: 'Keeping the answers of books that came up before. Hardly any two have the same number of pages here.', catches: ['book-by-book', 'Answers in order of size'] },
  ],
  random: (r, n = r.int(1, 4)) => ({ books: r.ints(n, 1, r.chance(0.2) ? 120 : 39) }),
  worst: (n) => ({ books: Array(n).fill(1000000) }),
  approaches: [{ code: { js: `
function strokesPerBook(books) {
  const answer = [];
  for (const pages of books) {
    let total = 0;
    for (let value = 1; value <= pages; value *= 10) {
      const front = Math.floor(pages / value);
      const digit = front % 10, rounds = Math.floor(front / 10);   //@ place
      total += value * (45 * rounds + (digit * (digit - 1)) / 2);
      total += digit * (pages % value + 1);        //@ add
    }
    answer.push(total);                            //@ done
  }
  return answer;
}
` } }],
}
