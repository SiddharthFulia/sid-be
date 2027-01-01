// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'very hard',
  sections: ['dp-sequences', 'two-pointers'],
  call: {
    name: 'fewestMoves',
    takes: { folders: { type: 'int[]', label: 'Numbers from left to right', min: 1, max: 1000000000, least: 1, upTo: 200000, most: 8 } },
    gives: 'int',
  },
  examples: [
    { in: { folders: [46, 20, 31, 12, 31, 20, 46, 58] }, out: 4, why: 'The first 20, both 31 and the second 46 stay. The other 20 and then 12 go to the left end, the other 46 and then 58 to the right end.' },
    { in: { folders: [70, 25, 25, 70, 70, 25] }, out: 2, why: 'The first 70 goes to the right and the last 25 to the left. Of both numbers only some of the folders stay.' },
    { in: { folders: [64, 48, 33, 17] }, out: 3, why: 'They stand exactly backwards. Any one of them may stay, and the other three have to move.' },
  ],
  hidden: [
    { name: 'A single folder', in: { folders: [7] }, breaks: 'Waiting for a second number before anything may stay. One folder is in order.' },
    { name: 'The same number everywhere', in: { folders: [5, 5, 5, 5] }, breaks: 'Asking for numbers that really grow. Equal numbers side by side are in order, so nothing moves.' },
    { name: 'One number stands in the wrong place', in: { folders: [10, 30, 20, 40] }, breaks: 'Letting 10, 30 and 40 stay and moving only the 20. It belongs between them, and no move puts it there.', catches: ['Keeps the longest row that rises'] },
    { name: 'The largest number twice', in: { folders: [35, 15, 25, 35] }, breaks: 'Letting a number stay only with all its folders. The 35 at the end may stay while the other one goes to the right.', catches: ['Lets a number stay only with all its folders', 'Lets only the smallest number stay in part'] },
    { name: 'The smallest number twice', in: { folders: [15, 25, 35, 15] }, breaks: 'Moving both 15 because one of them stands wrong. The first one can stay, and the other one goes to the left.', catches: ['Lets a number stay only with all its folders'] },
    { name: 'Two numbers, both only in part', in: { folders: [8, 8, 3, 3, 3, 8, 8, 8, 3] }, breaks: 'Always keeping one of two neighbouring numbers whole. Here three times 3 and three times 8 stay, and two 8 and one 3 move.', catches: ['Keeps one of two neighbours whole', 'Lets a number stay only with all its folders'] },
    { name: 'Numbers far apart', in: { folders: [1, 900, 1000000000] }, breaks: 'Looking for the number that is smaller by exactly one. The neighbour of 900 is 1 here, and all three stand rightly.', catches: ['Looks for the number that is one smaller'] },
    { name: 'Backwards', in: { folders: [90, 72, 55, 41, 28] }, breaks: 'Moving all five. One folder can always stay, and the others go to its left or right.' },
    { name: 'The middle number is torn apart', in: { folders: [20, 10, 10, 20, 30, 30] }, breaks: 'Letting 10, 10, 20, 30, 30 stay, although another 20 stands in front of them. A number in the middle has to stay with all its folders.', catches: ['Keeps the longest row that rises'] },
    { name: 'Largest size, already in order', size: 200000, make: 'worst', want: () => 0, breaks: 'Beginning anew for every smallest number. Each time the row goes on to the far right, 20 billion steps in total.', catches: ['every-smallest-number'] },
    { name: 'Largest size, two halves exchanged', size: 200000, make: (r, n) => ({ folders: r.list(n, (i) => 5 * ((i + (n >> 1)) % n) + r.int(1, 5)) }), want: ({ folders }) => folders.length >> 1, breaks: 'Beginning anew for every smallest number once more. Both halves stand in order, and each start runs to the end of its half.', catches: ['every-smallest-number'] },
    { name: 'Largest size, only four numbers', size: 200000, make: (r, n) => ({ folders: r.list(n, (i) => r.int(1, 2) + (i > n >> 1 ? r.int(0, 2) : 0)) }), breaks: 'Comparing each folder of one number with each folder of the next. That can be billions of pairs.' },
    { name: 'Largest size, by chance', size: 200000, make: (r, n) => ({ folders: r.ints(n, 1, 1000000000) }), breaks: 'Searching the shelf again for each number. There are about 200,000 different ones.' },
  ],
  random(r, n = r.int(1, 8)) {
    if (n > 8) return { folders: r.ints(n, 1, 1000000000) }
    const numbers = r.int(1, 5), gap = r.pick([1, 1, 4]), folders = r.ints(n, 1, numbers).map((x) => x * gap)
    if (r.chance(0.4)) { folders.sort((a, b) => a - b); for (let k = r.int(1, 2); k > 0; k--) folders.splice(r.int(0, n - 1), 0, folders.splice(r.int(0, n - 1), 1)[0]) }
    return { folders }
  },
  worst: (n) => ({ folders: Array.from({ length: n }, (_, i) => 3 * i + 1) }),
  approaches: [{ code: { js: `
function fewestMoves(folders) {
  const numbers = [...new Set(folders)].sort((a, b) => a - b);   //@ rank
  const rank = new Map(numbers.map((number, v) => [number, v + 1]));   //@ rank
  const toCome = new Array(numbers.length + 1).fill(0);  //@ rank
  for (const number of folders) toCome[rank.get(number)]++;   //@ rank
  const lowest = toCome.map(() => 0), whole = [...lowest], highest = [...lowest];   //@ rank
  let best = 0;                                          //@ rank
  for (const number of folders) {
    const v = rank.get(number);                          //@ below
    const below = toCome[v - 1] === 0 ? whole[v - 1] : 0;   //@ below
    if (lowest[v] === 0) {                               //@ below
      whole[v] = Math.max(lowest[v - 1], below);         //@ first
    }
    whole[v]++;                                          //@ count
    lowest[v]++;                                         //@ count
    highest[v] = Math.max(highest[v], lowest[v - 1], below) + 1;   //@ count
    toCome[v]--;                                         //@ count
    best = Math.max(best, highest[v]);                   //@ count
  }
  return folders.length - best;                          //@ end
}
` } }],
}
