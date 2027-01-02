// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['greedy'],
  call: {
    name: 'fewestRides',
    takes: {
      paintings: { type: 'int', label: 'Boxes with paintings', min: 0, max: 100000, most: 6 },
      vases: { type: 'int', label: 'Boxes with vases', min: 0, max: 100000, most: 6 },
      books: { type: 'int', label: 'Boxes with books', min: 0, max: 100000, most: 6 },
    },
    gives: 'int',
  },
  examples: [
    { in: { paintings: 4, vases: 3, books: 4 }, out: 6, why: 'There are 11 boxes. Five rides with two boxes bring up ten of them, and the last one rides alone.' },
    { in: { paintings: 2, vases: 1, books: 6 }, out: 6, why: 'No two boxes with books may ride together, so 6 rides are needed. The three others ride along.' },
    { in: { paintings: 0, vases: 2, books: 0 }, out: 2, why: 'Both boxes are of the same kind. Each has to ride alone.' },
  ],
  hidden: [
    { name: 'Nothing to carry', in: { paintings: 0, vases: 0, books: 0 }, breaks: 'Sending the lift once before looking whether a box is there.' },
    { name: 'A single box', in: { paintings: 0, vases: 0, books: 1 }, breaks: 'Counting only rides with two boxes. One box needs a ride as well.', catches: ['Forgets the boxes that are left alone'] },
    { name: 'Only one kind', in: { paintings: 0, vases: 7, books: 0 }, breaks: 'Dividing by two. Seven boxes of the same kind need seven rides.', catches: ['Half of the boxes, rounded up', 'Forgets the boxes that are left alone'] },
    { name: 'One of each', in: { paintings: 1, vases: 1, books: 1 }, breaks: 'Looking only at the largest number. Three boxes do not fit into one ride.', catches: ['Only the fullest kind', 'Rounds the half down'] },
    { name: 'The third kind has to help', in: { paintings: 3, vases: 3, books: 2 }, breaks: 'Bringing up paintings and vases together first. Then the two boxes with books ride alone.', catches: ['First the first two kinds, then the rest', 'Empties the two fullest kinds together', 'Takes the two emptiest kinds first'] },
    { name: 'One kind is exactly half', in: { paintings: 6, vases: 2, books: 4 }, breaks: 'Putting vases and books together. Every one of them is needed beside a painting.', catches: ['Takes the two emptiest kinds first'] },
    { name: 'One kind is more than half', in: { paintings: 2, vases: 9, books: 3 }, breaks: 'Dividing 14 boxes by two. The nine vases need nine rides.', catches: ['Half of the boxes, rounded up', 'Takes the two emptiest kinds first'] },
    { name: 'The fullest kind has nearly half', in: { paintings: 6, vases: 4, books: 3 }, breaks: 'Stopping at the six paintings. There are seven other boxes, one more than can ride beside them.', catches: ['Adds half of the third kind to the second', 'Only the fullest kind', 'Rounds the half down'] },
    { name: 'Three different numbers', in: { paintings: 5, vases: 9, books: 6 }, breaks: 'A formula that was tried only on kinds with equally many boxes. Twenty boxes need ten rides, not nine.', catches: ['Adds half of the third kind to the second', 'Only the fullest kind'] },
    { name: 'One kind is missing', in: { paintings: 4, vases: 0, books: 6 }, breaks: 'Taking a box of a kind that has none, or stopping as soon as one kind is empty.', catches: ['Half of the boxes, rounded up', 'Forgets the boxes that are left alone'] },
    { name: 'All equal and odd', in: { paintings: 5, vases: 5, books: 5 }, breaks: 'Rounding 7.5 rides down, or emptying two kinds first and then the third one.', catches: ['Rounds the half down', 'Only the fullest kind', 'First the first two kinds, then the rest', 'Empties the two fullest kinds together'] },
    { name: 'Largest size, all full', size: 300000, make: (r, n) => ({ paintings: Math.floor(n / 3), vases: Math.floor(n / 3), books: Math.floor(n / 3) }), want: ({ paintings }) => Math.ceil((3 * paintings) / 2), breaks: 'Looking at one kind only, or emptying two kinds first. Half of all boxes is the number here.', catches: ['Only the fullest kind', 'Empties the two fullest kinds together', 'First the first two kinds, then the rest'] },
    { name: 'Largest size, one box less', size: 300000, make: (r, n) => ({ paintings: Math.floor(n / 3), vases: Math.floor(n / 3) - 1, books: Math.floor(n / 3) }), breaks: 'Losing the last box when a number is odd. 299,999 boxes need 150,000 rides.', catches: ['Only the fullest kind', 'First the first two kinds, then the rest'] },
    { name: 'Largest size, three different numbers', size: 300000, make: (r, n) => { const most = Math.floor(n / 3); return { paintings: Math.floor(most * 0.6), vases: most, books: Math.floor(most * 0.7) } }, breaks: 'A formula that fits only if two kinds are equal. Half of 230,000 boxes is more than the 100,000 vases.', catches: ['Adds half of the third kind to the second', 'Only the fullest kind'] },
    { name: 'Largest size, one kind alone', size: 300000, make: (r, n) => ({ paintings: 0, vases: 0, books: Math.floor(n / 3) }), want: ({ books }) => books, breaks: 'Dividing by two. Every box rides alone.', catches: ['Half of the boxes, rounded up', 'Forgets the boxes that are left alone'] },
  ],
  random(r, n) {
    const high = n ? Math.min(100000, Math.ceil(n / 3)) : r.pick([2, 4, 6])
    return { paintings: r.int(0, high), vases: r.int(0, high), books: r.int(0, high) }
  },
  worst: (n) => ({ paintings: Math.min(100000, Math.ceil(n / 3)), vases: Math.min(100000, Math.ceil(n / 3)), books: Math.min(100000, Math.ceil(n / 3)) }),
  approaches: [{ code: { js: `
function fewestRides(paintings, vases, books) {
  const half = Math.ceil((paintings + vases + books) / 2);   //@ half
  const fullest = Math.max(paintings, vases, books);     //@ largest
  return Math.max(half, fullest);                        //@ end
}
` } }],
}
