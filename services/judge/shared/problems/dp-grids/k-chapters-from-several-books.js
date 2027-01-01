// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const sumOf = (book, t) => book.slice(0, t).reduce((a, b) => a + b, 0)
export default {
  level: 'hard',
  call: {
    name: 'mostFun',
    takes: {
      books: { type: 'int[][]', label: 'Marks, book by book', min: -1000, max: 1000, least: 1, upTo: 1000, most: 4 },
      k: { type: 'int', label: 'Chapters to read', min: 1, max: 2000, most: 6 },
    },
    gives: 'int',
    valid({ books, k }) {
      if (books.some((b) => !b.length)) return 'Every book needs at least one chapter.'
      const all = books.reduce((sum, b) => sum + b.length, 0)
      if (all > 2000) return 'All books together have at most 2,000 chapters.'
      if (k > all) return 'There are not that many chapters.'
    },
  },
  examples: [
    { in: { books: [[6, 9, 3], [-3, 0, 4], [-3, 5]], k: 4 }, out: 17, why: 'Two chapters of the first book and two of the last one: 6 + 9 - 3 + 5. The dull chapter is worth it, because the 5 comes after it.' },
    { in: { books: [[-4, -1], [-2, -6]], k: 2 }, out: -5, why: 'Everything is dull, but two chapters are promised. The first book gives -5, one chapter of each gives -6.' },
    { in: { books: [[3, -2, 6, 5]], k: 3 }, out: 7, why: 'There is only one book, so its first three chapters are read: 3 - 2 + 6.' },
  ],
  hidden: [
    { name: 'One book, one chapter', in: { books: [[-7]], k: 1 }, breaks: 'Beginning with 0 as the best sum so far. The only chapter is dull, but it has been promised, so the answer is -7.', catches: ['Reads fewer chapters if the rest is dull'] },
    { name: 'Good things come last', in: { books: [[-2, -1, 9], [1, 1, 1]], k: 3 }, breaks: 'Looking only at the next chapter of each book. Every 1 looks better than the -2, but behind it there is a 9.', catches: ['Always takes the best next chapter'] },
    { name: 'The second one is the best', in: { books: [[1, 9], [5, 6]], k: 2 }, breaks: 'Picking the two best marks, 9 and 6. Each of them stands behind another chapter, so this would take four.', catches: ['Takes the best chapters from anywhere'] },
    { name: 'No chapter twice', in: { books: [[1], [7]], k: 2 }, breaks: 'Filling the row from the small end. The chapter with the 7 is then added to a sum that holds it already, and 14 comes out.', catches: ['Uses a book more than once'] },
    { name: 'A book to keep closed', in: { books: [[-6, 2], [3, 4]], k: 2 }, breaks: 'Taking at least one chapter of every book. The first one is better left alone here.', catches: ['Opens every book'] },
    { name: 'A promise is a promise', in: { books: [[4], [-3, -2]], k: 2 }, breaks: 'Starting every number of chapters with the sum 0. Then stopping after the 4 looks allowed.', catches: ['Reads fewer chapters if the rest is dull'] },
    { name: 'The best start leaves a gap', in: { books: [[2, 9], [3, 5, 8]], k: 3 }, breaks: 'Taking the beginning with the best average. 2 and 9 have 5.5 each, but then only the 3 is left. The second book alone gives 16.', catches: ['Takes the beginning with the best average'] },
    { name: 'All of them', in: { books: [[2, -5], [4], [-1, 3]], k: 5 }, breaks: 'A row that is one place too short, or a loop that ends before the last chapter. All five have to be read here.' },
    { name: 'Largest size, two in each book', size: 2000, make: (r, n) => ({ books: r.list(n >> 1, () => [r.int(-1000, 1000), r.int(-1000, 1000)]), k: n >> 1 }), breaks: 'Trying every number for every book. With 1,000 books and three choices each there is no end to it.', catches: ['every-split', 'Always takes the best next chapter'] },
    { name: 'Largest size, every chapter', size: 2000, make: (r, n) => ({ books: r.shuffle(upTo(n).map((i) => i % 9)).reduce((list, v, i) => { if (i % 40) list[list.length - 1].push(v * 200 - 900); else list.push([v * 200 - 900]); return list }, []), k: n }), want: ({ books }) => books.flat().reduce((a, b) => a + b, 0), breaks: 'Recursion that only finds out at the end whether there are enough chapters. There is just one way, but it is the very last of countless ones.', catches: ['every-split'] },
    { name: 'One thick book', size: 2000, make: (r, n) => ({ books: [r.list(n, () => r.int(-1000, 1000))], k: n - 1 }), want: ({ books, k }) => sumOf(books[0], k), breaks: 'Adding up the first chapters again for each number of chapters. With 2,000 chapters in one book that is more than a billion additions.' },
    { name: 'Largest size, by chance', size: 2000, make: 'random', breaks: 'Remembering only the best place to stop in each book. How far to read depends on how many chapters are left for the other books.', catches: ['every-split', 'Opens every book'] },
  ],
  random(r, n) {
    const books = []
    let left = n || r.int(1, 8)
    while (left > 0) { const t = !n && books.length === 3 ? left : Math.min(left, r.int(1, n ? 80 : 4)); books.push(r.list(t, () => r.int(n ? -1000 : -5, n ? 1000 : 9))); left -= t }
    return { books, k: n ? Math.max(1, n >> 1) : r.int(1, Math.min(6, books.flat().length)) }
  },
  approaches: [{ code: { js: `
function mostFun(books, k) {
  const row = [0, ...new Array(k).fill(-Infinity)];          //@ begin
  for (let i = books.length - 1; i >= 0; i--) {
    const close = row.slice();                               //@ book
    for (let t = books[i].length - 1; t >= 0; t--) {
      const mark = books[i][t];
      for (let j = k; j > 0; j--) {
        row[j] = Math.max(close[j], mark + row[j - 1]);      //@ choose
      }
    }
  }
  return row[k];                                             //@ end
}
` } }],
}
