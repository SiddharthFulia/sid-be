// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const add = (xs) => xs.reduce((a, b) => a + b, 0)
const rises = (xs) => xs.every((x, i) => !i || x > xs[i - 1])
function paths(r, n, m, far) {
  const red = [], blue = []
  let field = 0
  while (red.length < n || blue.length < m) {
    field += r.int(1, far)
    const both = r.chance(0.3), first = both || r.chance(0.5)
    if (first && red.length < n) red.push(field)
    if ((both || !first) && blue.length < m) blue.push(field)
  }
  return { red, blue }
}
export default {
  level: 'medium',
  sections: ['greedy', 'dp-sequences'],
  call: {
    name: 'mostPoints',
    takes: {
      red: { type: 'int[]', label: 'Red path', min: 1, max: 1000000000, least: 1, upTo: 200000, most: 7 },
      blue: { type: 'int[]', label: 'Blue path', min: 1, max: 1000000000, least: 1, upTo: 200000, most: 7 },
    },
    gives: 'long',
    valid({ red, blue }) {
      if (!rises(red)) return 'Red path: every number has to be larger than the one before it.'
      if (!rises(blue)) return 'Blue path: every number has to be larger than the one before it.'
    },
  },
  examples: [
    { in: { red: [2, 5, 8, 14, 20], blue: [3, 8, 9, 10, 20, 21] }, out: 75, why: 'Begin on red with 2 and 5, change on field 8 and stay on blue: 2 + 5 + 8 + 9 + 10 + 20 + 21 = 75. Red alone gives 49, blue alone 71.' },
    { in: { red: [1, 5, 9], blue: [4, 12] }, out: 16, why: 'The paths never meet. So it is one or the other: 15 on red or 16 on blue.' },
    { in: { red: [7], blue: [7] }, out: 7, why: 'Both paths are one and the same field, and it counts once.' },
  ],
  hidden: [
    { name: 'The largest field, shared', in: { red: [1000000000], blue: [1000000000] }, breaks: 'Adding the shared field on both paths. That gives 2,000,000,000 in place of half as much.', catches: ['Counts a shared field twice'] },
    { name: 'Paths that never meet', in: { red: [4, 6, 7], blue: [1, 5, 12] }, breaks: 'Stopping as soon as one path has no more fields. Red ends first, and the 12 on blue decides.', catches: ['Stops when one path has ended'] },
    { name: 'A small field first', in: { red: [5, 9], blue: [5, 6, 7, 8] }, breaks: 'Changing to where the next number is larger. 9 beats 6, but 6, 7 and 8 together beat 9.', catches: ['Follows the larger next number'] },
    { name: 'Red first, then blue', in: { red: [1, 9, 10, 11], blue: [2, 3, 10, 40, 41] }, breaks: 'Taking the better one of the two paths as a whole. The best way needs the beginning of red and the end of blue.', catches: ['Takes one path as a whole'] },
    { name: 'One path is a single field', in: { red: [3], blue: [1, 2, 3, 4, 5, 6] }, breaks: 'Forgetting the fields behind the last crossing. Three of them lie only on blue.', catches: ['Stops when one path has ended'] },
    { name: 'Crossings side by side', in: { red: [1, 2, 3, 4], blue: [2, 3, 4, 5] }, breaks: 'Taking a shared field along into the next part. Here three crossings follow each other with nothing between them.', catches: ['Counts a shared field twice'] },
    { name: 'More than 32 bits', in: { red: [999999998, 999999999, 1000000000], blue: [1, 999999999] }, breaks: 'Adding up in an int. The sum is 2,999,999,997, and 32 bits end at 2,147,483,647.', catches: ['Adds up in 32 bits'] },
    { name: 'Largest size, never a crossing', size: 200000, make: 'worst', breaks: 'Looking for each red field on the blue path from its beginning. None is there, so all 40 billion comparisons are made.', catches: ['part-by-part', 'Adds up in 32 bits'] },
    { name: 'Largest size, one path twice', size: 200000, make: (r, n) => { const red = range(0, n).map((i) => 1000000000 - 7 * (n - 1 - i)); return { red, blue: [...red] } }, want: ({ red }) => add(red), breaks: 'Trying both ways at each crossing. Here all 200,000 fields are crossings, and the number of ways doubles at each.', catches: ['part-by-part', 'Counts a shared field twice', 'Adds up in 32 bits'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Any choice that looks only one field ahead. Here tens of thousands of crossings follow each other, each with its own decision.', catches: ['part-by-part', 'Follows the larger next number', 'Takes one path as a whole', 'Adds up in 32 bits'] },
  ],
  random: (r, n = 0) => (n ? paths(r, n, n, 5000) : paths(r, r.int(1, 6), r.int(1, 6), 3)),
  worst: (n) => ({ red: range(0, n).map((i) => 2 * i + 1), blue: range(0, n).map((i) => 2 * i + 2) }),
  approaches: [{ code: { js: `
function mostPoints(red, blue) {
  let i = 0, j = 0, onRed = 0, onBlue = 0;              //@ begin
  while (i < red.length || j < blue.length) {
    if (j === blue.length || (i < red.length && red[i] < blue[j])) {
      onRed += red[i];                                  //@ red
      i++;                                              //@ red
    } else if (i === red.length || blue[j] < red[i]) {
      onBlue += blue[j];                                //@ blue
      j++;                                              //@ blue
    } else {
      onRed = Math.max(onRed, onBlue) + red[i];         //@ cross
      onBlue = onRed;                                   //@ cross
      i++;                                              //@ cross
      j++;                                              //@ cross
    }
  }
  return Math.max(onRed, onBlue);                       //@ end
}
` } }],
}
