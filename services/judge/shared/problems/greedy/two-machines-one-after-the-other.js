// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['sorting'],
  call: {
    name: 'earliestEnd',
    takes: {
      cut: { type: 'int[]', label: 'Minutes on the saw', min: 1, max: 1000000, least: 1, upTo: 200000, most: 6 },
      paint: { type: 'int[]', label: 'Minutes in the paint booth', min: 1, max: 1000000, least: 1, upTo: 200000, most: 6 },
    },
    gives: 'long',
    valid: ({ cut, paint }) => (cut.length === paint.length ? undefined : 'Each piece needs a time on the saw and one in the booth.'),
  },
  examples: [
    { in: { cut: [4, 9, 8, 1, 6], paint: [2, 6, 9, 7, 5] }, out: 31, why: 'Call the pieces A to E. In the order D, C, B, E, A the booth waits for the first minute and once more for one minute, before C. With 29 minutes of painting that makes 31.' },
    { in: { cut: [3, 7], paint: [4, 2] }, out: 12, why: 'The first piece first: it is painted until minute 7, the second one is cut by 10 and painted by 12. The other way round it takes 13 minutes.' },
    { in: { cut: [5], paint: [3] }, out: 8, why: 'A single piece needs both times.' },
  ],
  hidden: [
    { name: 'One piece, both times', in: { cut: [1000000], paint: [1] }, breaks: 'Taking only the longer one of the two machines. A single piece needs one after the other.' },
    { name: 'Three pieces, one with a short coat', in: { cut: [4, 4, 5], paint: [7, 3, 7] }, breaks: 'Sorting by both times together. The second piece is the shortest in all, but its short coat of paint belongs to the end.', catches: ['Sorts by both times together'] },
    { name: 'A short cut and a shorter coat', in: { cut: [7, 2], paint: [6, 1] }, breaks: 'Short cuts first. The second piece has the shorter cut, but an even shorter coat of paint.', catches: ['Sorts by the time on the saw'] },
    { name: 'Two long coats of paint', in: { cut: [5, 8], paint: [8, 9] }, breaks: 'Long coats first. Then the booth waits 8 minutes at the start and not 5.', catches: ['Sorts by the time in the booth'] },
    { name: 'Two cuts longer than the paint', in: { cut: [5, 7], paint: [3, 4] }, breaks: 'Sorting by paint minus cut. That puts the first piece in front, −2 before −3, but the longer coat of the second one should come first.', catches: ['Sorts by the difference of the two times'] },
    { name: 'The booth waits twice', in: { cut: [7, 2, 8], paint: [8, 2, 7] }, breaks: 'A formula out of the two sums. 17 and 2 would be 19, but the booth has to wait in the middle as well.', catches: ['Takes the busier machine and one short time'] },
    { name: 'All cuts longer than the paint', in: { cut: [6, 7, 9], paint: [3, 5, 3] }, breaks: 'The right two groups, but the last group the wrong way round. The long coat of 5 has to go in front there.', catches: ['Puts the last group the wrong way round'] },
    { name: 'Equal times that lead in a circle', in: { cut: [3, 1, 1], paint: [3, 1, 4] }, breaks: 'One formula that compares two pieces, given to a sort function. The middle piece is equal to both others, but these are not equal to each other.', catches: ['Compares two pieces with one formula'] },
    { name: 'A piece that is equal to two others', in: { cut: [5, 1, 1, 2], paint: [2, 1, 5, 4] }, breaks: 'The same formula. The second piece is equal to the first and to the third, and hides that the third has to come long before the first.', catches: ['Compares two pieces with one formula'] },
    { name: 'All times equal', in: { cut: [3, 3, 3, 3], paint: [3, 3, 3, 3] }, breaks: 'Code that puts a piece with two equal times into both groups, or into none.' },
    { name: 'Given in the worst order', in: { cut: [9, 7, 4, 2, 1], paint: [1, 2, 4, 7, 9] }, breaks: 'Keeping the pieces as they come. Here every piece stands exactly where it does most harm.', catches: ['Sorts by both times together'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Searching all pieces that are left for the smallest time, again for every single one.', catches: ['from-both-ends'] },
    { name: 'Largest size, many equal times', size: 200000, make: (r, n) => ({ cut: r.ints(n, 1, 3), paint: r.ints(n, 1, 3) }), breaks: 'The same search again. With equal times everywhere it cannot stop early either.', catches: ['from-both-ends'] },
    { name: 'Largest size, the longest times', size: 200000, make: (r, n) => ({ cut: Array(n).fill(1000000), paint: Array(n).fill(1000000) }), want: ({ cut }) => (cut.length + 1) * 1000000, breaks: 'Sums in 32 bits. The end is at 200,001,000,000 minutes.', catches: ['from-both-ends'] },
  ],
  random(r, n = r.int(1, 6)) {
    const high = n > 6 ? 1000000 : r.pick([3, 9])
    return { cut: r.ints(n, 1, high), paint: r.ints(n, 1, high) }
  },
  worst: (n) => ({ cut: range(0, n).map((i) => 1 + ((i * 7919) % 99991)), paint: range(0, n).map((i) => 1 + ((i * 104729) % 99989)) }),
  approaches: [{ code: { js: `
function earliestEnd(cut, paint) {
  const front = [], back = [];
  for (let i = 0; i < cut.length; i++) {               //@ front back
    (cut[i] <= paint[i] ? front : back).push(i);       //@ front back
  }
  front.sort((x, y) => cut[x] - cut[y]);               //@ front
  back.sort((x, y) => paint[y] - paint[x]);            //@ back
  let sawn = 0, done = 0;
  for (const i of [...front, ...back]) {
    sawn += cut[i];                                    //@ saw
    done = Math.max(done, sawn) + paint[i];            //@ booth
  }
  return done;                                         //@ end
}
` } }],
}
