// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const even = (n) => n - (n % 2)
const wovenIds = (n) => range(0, n).map((p) => (p % 2 ? (n >> 1) + (p >> 1) : p >> 1))
export default {
  level: 'easy',
  sections: ['two-pointers'],
  call: {
    name: 'mixTheLine',
    takes: { line: { type: 'int[]', label: 'Numbers from front to back', min: 0, max: 1000000000, least: 2, upTo: 200000, most: 10 } },
    gives: 'int[]',
    valid: ({ line }) => (line.length % 2 ? 'Both classes have equally many children, so the line needs an even length.' : undefined),
  },
  examples: [
    { in: { line: [6, 2, 9, 4, 7, 1, 8, 3, 5, 10] }, out: [6, 1, 2, 8, 9, 3, 4, 5, 7, 10], why: 'Class one is 6 2 9 4 7, class two is 1 8 3 5 10. Take one child from each in turn, class one first.' },
    { in: { line: [15, 8] }, out: [15, 8], why: 'One child in each class. They stand in the right order already.' },
    { in: { line: [20, 20, 20, 20, 20, 11, 11, 11, 11, 11] }, out: [20, 11, 20, 11, 20, 11, 20, 11, 20, 11], why: 'All of class one wear the same number, and so do all of class two. So the two numbers take turns.' },
  ],
  hidden: [
    { name: 'One child in each class', in: { line: [4, 9] }, breaks: 'Beginning with class two. The 4 belongs to class one and walks in front.', catches: ['Begins with class two'] },
    { name: 'Two in each class', in: { line: [6, 1, 8, 3] }, breaks: 'Writing into the line that is still being read. The 8 goes to the second place and covers the 1, which had not moved yet.', catches: ['Writes into the line it still reads from'] },
    { name: 'Three in each class', in: { line: [5, 0, 8, 1, 7, 3] }, breaks: 'Letting two children change places. The 0 lands behind the 8 then, although it stood in front of it.', catches: ['Lets two children change places'] },
    { name: 'A mirror', in: { line: [3, 4, 4, 3] }, breaks: 'Walking through class two from the back. That gives 3 3 4 4 here.', catches: ['Takes class two from the back'] },
    { name: 'All wear the same number', in: { line: [7, 7, 7, 7, 7, 7] }, breaks: 'Searching a child by its number. The search always ends at the first 7, so five places in the new line stay empty.', catches: ['Searches each child by its number'] },
    { name: 'The smallest and the largest number', in: { line: [1000000000, 0, 0, 1000000000, 1000000000, 0] }, breaks: 'Searching by the number again. Both numbers occur in both classes.', catches: ['Searches each child by its number', 'Begins with class two'] },
    { name: 'Largest size, rising', size: 200000, make: (r, n) => ({ line: range(0, even(n)) }), want: ({ line }) => wovenIds(line.length), breaks: 'Moving the children forward one by one. All together they walk past a neighbour almost 5 billion times.', catches: ['step-by-step', 'Writes into the line it still reads from', 'Takes class two from the back'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Moving the children forward one by one, and every rule that only looks right on short lines.', catches: ['step-by-step', 'Lets two children change places', 'Begins with class two'] },
  ],
  random: (r, n = 2 * r.int(1, 5)) => ({ line: r.ints(Math.max(2, even(n)), 0, n > 10 ? 1000000000 : 9) }),
  worst: (n) => ({ line: range(0, Math.max(2, even(n))) }),
  approaches: [{ code: { js: `
function mixTheLine(line) {
  const half = line.length / 2;            //@ begin
  const mixed = Array(line.length);        //@ begin
  for (let i = 0; i < half; i++) {
    mixed[2 * i] = line[i];                //@ pair
    mixed[2 * i + 1] = line[half + i];     //@ pair
  }
  return mixed;                            //@ end
}
` } }],
}
