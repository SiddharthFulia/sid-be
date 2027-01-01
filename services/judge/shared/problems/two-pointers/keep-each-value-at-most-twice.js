// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['arrays'],
  call: {
    name: 'keepTwo',
    takes: { books: { type: 'int[]', label: 'Books in order', min: 1, max: 1000000000, least: 0, upTo: 200000, most: 10 } },
    gives: 'int[]',
    valid: ({ books }) => (books.some((x, i) => i && x < books[i - 1]) ? 'Books: write the numbers in rising order.' : undefined),
  },
  examples: [
    { in: { books: [3, 3, 3, 5, 5, 8, 8, 8, 8] }, out: [3, 3, 5, 5, 8, 8], why: 'One copy of 3 and two copies of 8 are too many. Number 5 is there exactly twice, so both stay.' },
    { in: { books: [1, 4, 4, 6] }, out: [1, 4, 4, 6], why: 'No title comes more than twice, so nothing has to go.' },
    { in: { books: [7, 7, 7] }, out: [7, 7], why: 'Two of the three copies stay, not none of them.' },
  ],
  hidden: [
    { name: 'No books', in: { books: [] }, breaks: 'Code that puts the first two entries on the shelf without looking whether there are any.', catches: ['Takes the first two without looking'] },
    { name: 'One book', in: { books: [7] }, breaks: 'The same once more: the first entry exists, but a second one does not.', catches: ['Takes the first two without looking'] },
    { name: 'Five copies of one title', in: { books: [6, 6, 6, 6, 6] }, breaks: 'Deleting a book and stepping on at once. The next copy has moved up to this very place and is never looked at.', catches: ['Steps on after a deletion'] },
    { name: 'A pair behind three copies', in: { books: [4, 4, 4, 9, 9] }, breaks: 'Comparing with the entry two places before the one you read. The first 9 has been copied there already, so the second 9 looks like a third one.', catches: ['Compares with the list instead of the result'] },
    { name: 'Nothing but pairs', in: { books: [1, 1, 2, 2, 3, 3] }, breaks: 'A counter for repeats that is not set back when a new title begins. From the second pair on it is too high.', catches: ['Never sets the counter back'] },
    { name: 'Too many copies at the end', in: { books: [2, 4, 9, 9, 9] }, breaks: 'Throwing out a title altogether because it comes too often. Two copies of 9 have to stay.', catches: ['Throws out the whole title'] },
    { name: 'Smallest and largest number', in: { books: [1, 1, 1, 1000000000, 1000000000, 1000000000] }, breaks: 'Java code that compares Integer objects with ==. From 128 on, two equal numbers are usually two different objects.', catches: ['Compares with the list instead of the result'] },
    { name: 'Largest size, one title', size: 200000, make: (r, n) => ({ books: Array(n).fill(1000000000) }), want: () => [1000000000, 1000000000], breaks: 'Closing the gap after every deletion: 199,998 times everything behind it moves up, about 20 billion moves.', catches: ['delete-the-third', 'Throws out the whole title'] },
    { name: 'Largest size, all different', size: 200000, make: (r, n) => ({ books: range(1, n + 1) }), want: ({ books }) => books, breaks: 'Searching the result for copies of every new book. It grows to 200,000 entries here, and nothing ever leaves.' },
    { name: 'Long list, three of each', size: 20000, make: 'worst', breaks: 'Comparing with an entry that has been overwritten. Here every title has one copy too many, so that goes wrong all along the list.', catches: ['Compares with the list instead of the result'] },
    { name: 'Largest size, mixed', size: 200000, make: 'random', breaks: 'Deleting book by book. About ten copies of each title are there, so some 160,000 books have to go, and each one moves the rest.', catches: ['delete-the-third', 'Never sets the counter back', 'Throws out the whole title'] },
  ],
  random: (r, n = r.int(0, 9)) => ({ books: r.ints(n, 1, n > 9 ? Math.ceil(n / 10) : r.pick([2, 3, 5])).sort((a, b) => a - b) }),
  worst: (n) => ({ books: range(0, n).map((i) => Math.floor(i / 3) + 1) }),
  approaches: [{ code: { js: `
function keepTwo(books) {
  let write = 0;                                             //@ begin
  for (let read = 0; read < books.length; read++) {
    if (write < 2 || books[read] !== books[write - 2]) {     //@ look
      books[write] = books[read];                            //@ keep
      write++;                                               //@ keep
    }
  }
  books.length = write;                                      //@ end
  return books;                                              //@ end
}
` } }],
}
