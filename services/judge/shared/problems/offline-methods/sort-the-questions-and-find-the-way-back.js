// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['sorting'],
  call: {
    name: 'handOut',
    takes: {
      shelves: { type: 'int[]', label: 'Shelf each reader named', min: 1, max: 1000000000, least: 0, upTo: 200000, most: 7 },
      pile: { type: 'int[]', label: 'Books as they were fetched', min: 1, max: 1000000000, least: 0, upTo: 200000, most: 7 },
    },
    gives: 'int[]',
    valid: ({ shelves, pile }) => (shelves.length === pile.length ? undefined : 'There has to be one book for each reader.'),
  },
  examples: [
    { in: { shelves: [34, 7, 52, 7, 18], pile: [63, 29, 46, 81, 15] }, out: [81, 63, 15, 29, 46], why: 'The helper went to 7, 7, 18, 34 and 52. So 63 and 29 are for readers 1 and 3, who both named shelf 7, 46 is for reader 4, 81 for reader 0 and 15 for reader 2.' },
    { in: { shelves: [3, 12], pile: [40, 50] }, out: [40, 50], why: 'The readers happen to stand in the order of the shelves, so the books stay as they lie.' },
  ],
  hidden: [
    { name: 'Nobody waits', in: { shelves: [], pile: [] }, breaks: 'Code that looks at the first reader or the first book before it asks whether there is one.' },
    { name: 'A single reader', in: { shelves: [1000000000], pile: [1000000000] }, breaks: 'A list with one place for each shelf number. For one reader it would need a billion places.' },
    { name: 'Three in a ring', in: { shelves: [20, 30, 10], pile: [5, 6, 7] }, breaks: 'Mixing up “whose book is this” and “which book is mine”. With two readers who change places both are the same, with three in a ring they are not.', catches: ['Uses the order the wrong way round'] },
    { name: 'All from one shelf', in: { shelves: [8, 8, 8, 8], pile: [4, 2, 9, 2] }, breaks: 'Looking each shelf up by its number. All four get the same book then, although four were fetched.', catches: ['Gives all readers of a shelf the same book'] },
    { name: 'Same shelf, far apart', in: { shelves: [6, 1, 9, 6], pile: [11, 12, 13, 14] }, breaks: 'A sorting that turns equal shelves round. Reader 0 was served before reader 3.', catches: ['Serves equal shelves from behind', 'Gives all readers of a shelf the same book'] },
    { name: 'One, two and three digits', in: { shelves: [100, 9, 20], pile: [1, 2, 3] }, breaks: 'Comparing numbers as texts. Then 100 comes before 20, and 9 comes last of all.', catches: ['Sorts the shelves as texts'] },
    { name: 'The last one is served first', in: { shelves: [5, 4, 3, 2], pile: [21, 22, 23, 24] }, breaks: 'Giving out the pile as it lies. Here the whole line stands the other way round.', catches: ['Hands out the pile as it lies'] },
    { name: 'Largest size, the line backwards', size: 200000, make: (r, n) => ({ shelves: range(0, n).map((i) => 3 * (n - i)), pile: range(1, n + 1) }), want: ({ pile }) => [...pile].reverse(), breaks: 'Counting for each reader how many are served before. That is 40 billion comparisons.', catches: ['count-who-is-served-before', 'Hands out the pile as it lies'] },
    { name: 'Largest size, all from one shelf', size: 200000, make: (r, n) => ({ shelves: Array(n).fill(77), pile: r.ints(n, 1, 1000000000) }), want: ({ pile }) => pile, breaks: 'A sorting that does not keep the order of equal shelves. In a small list it often happens to keep it, in a large one it does not.', catches: ['Serves equal shelves from behind', 'Gives all readers of a shelf the same book', 'count-who-is-served-before'] },
    { name: 'Largest size, by chance', size: 200000, make: (r, n) => { const shelves = r.shuffle(range(0, n).map((i) => 1 + 4999 * i)); return { shelves, pile: [...shelves].sort((a, b) => a - b) } }, want: ({ shelves }) => shelves, breaks: 'Searching the whole pile again for each reader. Every book bears the number of its shelf here, so a wrong one would show at once.', catches: ['count-who-is-served-before', 'Uses the order the wrong way round', 'Sorts the shelves as texts'] },
  ],
  random: (r, n = r.int(0, 7)) => ({ shelves: r.ints(n, 1, n > 7 ? 1000000000 : r.pick([4, 12])), pile: n > 7 ? r.ints(n, 1, 1000000000) : r.shuffle(range(1, 10)).slice(0, n) }),
  worst: (n) => ({ shelves: range(0, n).map((i) => (i * 7919) % 100003 + 1), pile: range(1, n + 1) }),
  approaches: [{ code: { js: `
function handOut(shelves, pile) {
  const order = shelves.map((_, reader) => reader);    //@ sort
  order.sort((a, b) => shelves[a] - shelves[b]);       //@ sort
  const books = new Array(shelves.length).fill(0);
  for (let i = 0; i < order.length; i++) {
    const reader = order[i];                           //@ give
    books[reader] = pile[i];                           //@ give
  }
  return books;                                        //@ end
}
` } }],
}
