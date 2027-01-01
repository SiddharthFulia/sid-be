// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const inOrder = (xs) => [...xs].sort((a, b) => a - b)
export default {
  level: 'easy',
  sections: ['sorting'],
  call: {
    name: 'mergeInto',
    takes: {
      shelf: { type: 'int[]', label: 'Shelf with free places', min: 0, max: 1000000, least: 1, upTo: 100000, most: 9 },
      extra: { type: 'int[]', label: 'Extra files', min: 0, max: 1000000, least: 0, upTo: 50000, most: 6 },
    },
    gives: 'int[]',
    valid({ shelf, extra }) {
      const filled = shelf.length - extra.length
      if (filled < 0) return `Shelf: it has ${shelf.length} places, but ${extra.length} extra files have to fit on it.`
      if (shelf.slice(filled).some((x) => x !== 0)) return `Shelf: the last ${extra.length} places have to be free, that is 0.`
      if (shelf.some((x, i) => i > 0 && i < filled && x < shelf[i - 1])) return 'Shelf: the files have to be in rising order.'
      if (extra.some((x, i) => i > 0 && x < extra[i - 1])) return 'Extra files: they have to be in rising order.'
    },
  },
  examples: [
    { in: { shelf: [2, 5, 9, 12, 0, 0, 0], extra: [1, 6, 9] }, out: [1, 2, 5, 6, 9, 9, 12], why: 'Four files were there, three come in. File 1 has to go to the very front, and the two 9s stand next to each other.' },
    { in: { shelf: [0, 3, 0, 0], extra: [4, 8] }, out: [0, 3, 4, 8], why: 'The first 0 is a file, the last two are free places. The extra files fit in behind without moving anything.' },
    { in: { shelf: [0, 0], extra: [7, 7] }, out: [7, 7], why: 'There is no file on the shelf, both places are free.' },
    { in: { shelf: [6, 11], extra: [] }, out: [6, 11], why: 'The box was empty, so the shelf stays as it is.' },
  ],
  cases: [
    { name: 'One file on each side', in: { shelf: [4, 0], extra: [3] } },
    { name: 'All extra files come first', in: { shelf: [7, 8, 9, 0, 0], extra: [1, 2] } },
    { name: 'All extra files come last', in: { shelf: [1, 2, 0, 0, 0], extra: [3, 4, 5] } },
    { name: 'Only equal numbers', in: { shelf: [5, 5, 0, 0], extra: [5, 5] } },
    { name: 'Files with the number 0', in: { shelf: [0, 0, 6, 0, 0], extra: [0, 2] } },
    { name: 'File 0, then larger ones', in: { shelf: [0, 4, 7, 0], extra: [5] } },
    { name: 'In turns', in: { shelf: [1, 3, 5, 0, 0, 0], extra: [2, 4, 6] } },
    { name: 'One, two and three digits', in: { shelf: [9, 100, 0, 0], extra: [10, 11] } },
    { name: 'Largest number', in: { shelf: [1000000, 0], extra: [1000000] } },
    { name: 'An empty shelf and one file', in: { shelf: [0], extra: [7] } },
  ],
  large: [1000, 100000],
  random(r, n) {
    const size = n ?? r.int(1, 9), m = n ? n >> 1 : r.int(0, Math.min(6, size)), far = n ? 1000000 : r.pick([5, 12, 30])
    return { shelf: [...inOrder(r.ints(size - m, 0, far)), ...Array(m).fill(0)], extra: inOrder(r.ints(m, 0, far)) }
  },
  worst(n) {
    const m = n >> 1
    return { shelf: [...range(m, n), ...Array(m).fill(0)], extra: range(0, m) }
  },
  approaches: [{ code: { js: `
function mergeInto(shelf, extra) {
  let i = shelf.length - extra.length - 1;           //@ begin
  let j = extra.length - 1;                          //@ begin
  let place = shelf.length - 1;                      //@ begin
  while (j >= 0) {
    if (i >= 0 && shelf[i] > extra[j]) {
      shelf[place] = shelf[i];                       //@ old
      i--;                                           //@ old
    } else {
      shelf[place] = extra[j];                       //@ extra
      j--;                                           //@ extra
    }
    place--;
  }
  return shelf;                                      //@ end
}
` } }],
}
