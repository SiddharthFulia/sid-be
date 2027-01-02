// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const list = (xs) => (xs.length < 2 ? `${xs[0] ?? ''}` : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`)
const many = (n) => Math.max(1, Math.floor(n * 0.75))
const near = (r, n) => [r.int(0, n >> 4), r.int(n - 1 - (n >> 4), n - 1)]
const tidy = (r, n) => { let x = r.int(1, 5); return range(0, n).map(() => { const now = x; x += r.int(0, 8); return now }) }
export default {
  level: 'easy',
  sections: ['arrays', 'sorting'],
  call: {
    name: 'stretchesInOrder',
    takes: {
      shelf: { type: 'int[]', label: 'Number of each book', min: 1, max: 2000000, least: 1, upTo: 200000, most: 10 },
      checks: { type: 'int[][]', label: 'Checks: first, last', min: 0, max: 199999, least: 1, upTo: 150000, most: 6 },
    },
    gives: 'bool[]',
    valid({ shelf, checks }) {
      if (checks.some((x) => x.length !== 2)) return 'Each check has two numbers: the first place and the last one.'
      if (checks.some(([a, b]) => a > b)) return 'A check ends before it begins.'
      if (checks.some((x) => x[1] >= shelf.length)) return `A check goes beyond the shelf. The last place is ${shelf.length - 1}.`
      return undefined
    },
  },
  examples: [
    { in: { shelf: [14, 20, 20, 31, 17, 25, 40, 38], checks: [[0, 3], [2, 5], [4, 6], [7, 7]] }, out: [true, false, true, true], why: 'Two copies of 20 side by side are fine. From place 3 to 4 the number falls from 31 to 17. The stretch 4 to 6 begins with this 17, and inside it nothing falls. One book alone is always in order.' },
    { in: { shelf: [5, 9, 2, 7], checks: [[0, 3], [0, 1], [1, 2], [2, 3]] }, out: [false, true, false, true], why: 'The ends 5 and 7 look right, but between them stands a 2 behind a 9.' },
  ],
  hidden: [
    { name: 'One book', in: { shelf: [2000000], checks: [[0, 0]] }, breaks: 'A way that needs two neighbours. One book alone is in order.' },
    { name: 'The fall is just before the stretch', in: { shelf: [9, 1, 2, 3], checks: [[1, 3], [1, 1], [0, 3]] }, breaks: 'Counting the mark at the first place. It compares 1 with the 9, which stands outside.', catches: ['Looks at the book before the stretch too'] },
    { name: 'The fall is just behind the stretch', in: { shelf: [3, 4, 5, 1], checks: [[0, 2], [2, 2], [0, 3]] }, breaks: 'Comparing the last book with the one behind it.', catches: ['Looks at the book behind the stretch too'] },
    { name: 'The last two books are swapped', in: { shelf: [1, 2, 4, 3], checks: [[0, 3], [2, 3], [0, 2]] }, breaks: 'Stopping one pair too early. The only fall is between the last two.', catches: ['Leaves out the last pair'] },
    { name: 'All copies of one book', in: { shelf: [7, 7, 7, 7, 7], checks: [[0, 4], [1, 2], [3, 3]] }, breaks: 'Asking for numbers that rise. Equal neighbours are in order.', catches: ['Does not allow equal neighbours'] },
    { name: 'Good ends, trouble between them', in: { shelf: [1, 8, 3, 9], checks: [[0, 3], [0, 2], [0, 1]] }, breaks: 'Comparing only the first book with the last.', catches: ['Compares only the two ends', 'Compares every book with the first one'] },
    { name: 'The shelf stands the wrong way round', in: { shelf: [6, 5, 4, 3, 2], checks: [[0, 4], [2, 3], [4, 4], [0, 0]] }, breaks: 'Calling a stretch tidy that falls all the time. Only the single books are in order.' },
    { name: 'Three thousand books, by chance', size: 3000, make: 'random', breaks: 'A mark at the edge that is counted wrongly. Many of these checks begin or end right at a fall.', catches: ['Looks at the book before the stretch too', 'Looks at the book behind the stretch too', 'Leaves out the last pair', 'Does not allow equal neighbours'] },
    { name: 'Largest size, short stretches', size: 200000, make: 'random', breaks: 'Marking anew for each check. A list of the length of the shelf, made 150,000 times, is far too much.' },
    { name: 'Largest size, all in order', size: 200000, make: (r, n) => ({ shelf: tidy(r, n), checks: r.list(many(n), () => near(r, n)) }), breaks: 'Walking until something falls. Nothing ever does, so each of the 150,000 walks goes to the very end.', catches: ['book-by-book'] },
    { name: 'Largest size, one fall near the end', size: 200000, make: (r, n) => { const shelf = tidy(r, n), at = n - 1 - r.int(0, n >> 5); shelf[at] = 1; return { shelf, checks: r.list(many(n), () => near(r, n)) } }, breaks: 'Stopping at the first fall. It saves nothing here, because the fall comes after nearly the whole stretch.', catches: ['book-by-book'] },
  ],
  random: (r, n = 0) => {
    const size = n || r.int(1, 9), stretch = () => { const a = r.int(0, size - 1); return [a, Math.min(size - 1, a + r.int(0, n ? 12 : 4))] }
    let x = r.int(1, 9)
    const shelf = range(0, size).map(() => { x = r.int(0, 5) ? x + r.int(0, 3) : r.int(1, n ? 2000000 : 9); x = Math.min(x, 2000000); return x })
    return { shelf, checks: r.list(n ? many(n) : r.int(1, 6), stretch) }
  },
  worst: (n) => ({ shelf: range(1, n + 1), checks: range(0, many(n)).map(() => [0, n - 1]) }),
  approaches: [{ code: { js: `
function stretchesInOrder(shelf, checks) {
  const reach = shelf.map((_, i) => i);             //@ start
  for (let i = shelf.length - 2; i >= 0; i--) {
    if (shelf[i + 1] >= shelf[i]) reach[i] = reach[i + 1];  //@ reach
  }
  return checks.map(([first, last]) => reach[first] >= last);  //@ answer end
}
` } }],
}
