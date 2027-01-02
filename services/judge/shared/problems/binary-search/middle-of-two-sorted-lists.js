// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const some = (n, word = 'number') => `${n} ${word}${n === 1 ? '' : 's'}`
export default {
  level: 'hard',
  sections: ['two-pointers'],
  call: {
    name: 'middleValue',
    takes: {
      a: { type: 'int[]', label: 'First sorted list', min: -1000000, max: 1000000, least: 0, upTo: 100000, most: 8 },
      b: { type: 'int[]', label: 'Second sorted list', min: -1000000, max: 1000000, least: 0, upTo: 100000, most: 8 },
    },
    gives: 'double',
    valid({ a, b }) {
      if (!a.length && !b.length) return 'First sorted list: at least one of the two lists needs a number.'
      if (a.some((x, i) => i && x < a[i - 1])) return 'First sorted list: the numbers have to be in rising order.'
      if (b.some((x, i) => i && x < b[i - 1])) return 'Second sorted list: the numbers have to be in rising order.'
      return undefined
    },
  },
  examples: [
    { in: { a: [3, 20, 26, 31], b: [5, 8, 12, 17, 24] }, out: 17, why: 'All nine in order are 3, 5, 8, 12, 17, 20, 24, 26, 31. Four stand before the 17 and four behind it.' },
    { in: { a: [4, 10], b: [7, 12] }, out: 8.5, why: 'In order: 4, 7, 10, 12. The two in the middle are 7 and 10, and their mean is 8.5.' },
    { in: { a: [], b: [-6, -1, 2] }, out: -1, why: 'With one list empty, the middle of the other one is the answer.' },
  ],
  hidden: [
    { name: 'One number in all', in: { a: [7], b: [] }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'One number each', in: { a: [2], b: [5] }, breaks: 'Code that rounds the mean down to a whole number.', catches: ['Takes only one number when the count is even', 'Rounds the mean down to a whole number'] },
    { name: 'All of a before all of b', in: { a: [1, 2, 3], b: [10, 20, 30, 40] }, breaks: 'Code that takes the mean of the two middles.', catches: ['Takes the mean of the two middles'] },
    { name: 'All of b before all of a', in: { a: [15, 16, 18], b: [1, 4, 9] }, breaks: 'Code that puts one list behind the other without merging.', catches: ['Takes the mean of the two middles', 'Takes only one number when the count is even', 'Puts one list behind the other without merging'] },
    { name: 'Everything equal', in: { a: [6, 6, 6], b: [6, 6] }, breaks: 'The smaller of two values where the larger one is meant, or the other way round.' },
    { name: 'One small number against many', in: { a: [1], b: [2, 3, 5, 8, 21, 34, 55] }, breaks: 'Code that takes only one number when the count is even.', catches: ['Takes the mean of the two middles', 'Takes only one number when the count is even', 'Rounds the mean down to a whole number'] },
    { name: 'Two small numbers against many', in: { a: [4, 5, 7, 9, 12, 16, 20, 33], b: [1, 2] }, breaks: 'Code that puts one list behind the other without merging, or that takes the mean of the two middles.', catches: ['Takes the mean of the two middles', 'Takes only one number when the count is even', 'Puts one list behind the other without merging'] },
    { name: 'Second list empty, even count', in: { a: [3, 8, 9, 20], b: [] }, breaks: 'Code that rounds the mean down to a whole number, or that takes only one number when the count is even.', catches: ['Takes only one number when the count is even', 'Rounds the mean down to a whole number'] },
    { name: 'Mean below zero', in: { a: [-9, -4], b: [-7, -2] }, breaks: 'Code that rounds the mean down to a whole number, or that takes only one number when the count is even.', catches: ['Takes only one number when the count is even', 'Rounds the mean down to a whole number'] },
    { name: 'Smallest and largest values', in: { a: [-1000000, 1000000], b: [999999] }, breaks: 'Code that takes the mean of the two middles.', catches: ['Takes the mean of the two middles'] },
    { name: 'One list lies around the other', in: { a: [-3], b: [-1000000, 1000000] }, breaks: 'Code that puts one list behind the other. Here one lies in the middle of the other.', catches: ['Takes the mean of the two middles', 'Puts one list behind the other without merging'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Code that puts one list behind the other without merging, or that rounds the mean down to a whole number.', catches: ['Takes the mean of the two middles', 'Takes only one number when the count is even', 'Rounds the mean down to a whole number', 'Puts one list behind the other without merging'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Code that takes only one number when the count is even, or that rounds the mean down to a whole number.', catches: ['Takes only one number when the count is even', 'Rounds the mean down to a whole number'] },
  ],
  random(r, n) {
    const reach = n ? 1000000 : 12, make = (k) => r.ints(k, -reach, reach).sort((x, y) => x - y)
    return { a: make(n ?? r.int(0, 6)), b: make(n ?? r.int(1, 6)) }
  },
  worst: (n) => ({ a: range(0, n).map((i) => 2 * i), b: range(0, n).map((i) => 2 * i + 1) }),
  approaches: [{ code: { js: `
function middleValue(a, b) {
  if (a.length > b.length) [a, b] = [b, a];
  const n = a.length, m = b.length;
  const half = (n + m + 1) >> 1;            //@ begin
  let lo = 0, hi = n;                       //@ begin
  while (true) {
    const i = (lo + hi) >> 1, j = half - i;
    const aLeft = i > 0 ? a[i - 1] : -Infinity;
    const aRight = i < n ? a[i] : Infinity;
    const bLeft = j > 0 ? b[j - 1] : -Infinity;
    const bRight = j < m ? b[j] : Infinity;
    if (aLeft > bRight) {
      hi = i - 1;                           //@ earlier
    } else if (bLeft > aRight) {
      lo = i + 1;                           //@ later
    } else {                                //@ fits
      const left = Math.max(aLeft, bLeft);
      if ((n + m) % 2 === 1) return left;   //@ odd
      return (left + Math.min(aRight, bRight)) / 2;   //@ even
    }
  }
}
` } }],
}
