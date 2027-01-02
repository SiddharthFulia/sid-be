// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const two = (m) => m * (m - 1) / 2
const primesUpTo = (n) => { const out = new Uint8Array(n + 1), list = []; for (let i = 2; i <= n; i++) if (!out[i]) { list.push(i); for (let j = i * i; j <= n; j += i) out[j] = 1 } return list }
const LARGEST = 1000000
export default {
  level: 'hard',
  sections: ['arrays', 'hashing'],
  call: {
    name: 'mostBags',
    takes: { boxes: { type: 'int[]', label: 'Beads in each box', min: 1, max: LARGEST, least: 2, upTo: 500000, most: 8 } },
    gives: 'long[]',
  },
  examples: [
    { in: { boxes: [24, 14, 40, 16, 9] }, out: [8, 3], why: '24 and 40 beads make 8 bags with 3 and 5 beads. 24 and 16 make 8 bags as well, and so do 40 and 16. No other pair gives more than 3.' },
    { in: { boxes: [10, 7, 4, 7] }, out: [7, 1], why: 'The two boxes with 7 beads make 7 bags, each with one bead of both colours. 10 and 4 give only 2.' },
    { in: { boxes: [9, 25, 4] }, out: [1, 3], why: 'No two of them have a common divisor above 1. So each of the three pairs fits only into a single bag.' },
  ],
  hidden: [
    { name: 'Only two boxes', in: { boxes: [6, 15] }, breaks: 'Trying a box with itself. 15 and 15 would give 15 bags, but there is only one box with 15 beads.', catches: ['Is content with a single box'] },
    { name: 'Twice the same box', in: { boxes: [21, 10, 21, 14] }, breaks: 'Putting the numbers into a set first. Then only one 21 is left, and 7 bags look like the best.', catches: ['Looks at each size once'] },
    { name: 'Three times the same box', in: { boxes: [8, 5, 8, 8] }, breaks: 'Counting neighbours in the sorted list. Three equal boxes form 3 pairs, and only 2 of them stand side by side.', catches: ['Only neighbours in sorted order', 'Counts one pair only'] },
    { name: 'The largest do not fit', in: { boxes: [50, 12, 49, 18] }, breaks: 'Choosing the two fullest boxes. 50 and 49 share nothing, while 12 and 18 give 6 bags.', catches: ['Only the two largest'] },
    { name: 'Far apart in the row', in: { boxes: [10, 11, 13, 30] }, breaks: 'Sorting and comparing neighbours. 10 and 30 belong together, and two other numbers stand between them.', catches: ['Only neighbours in sorted order'] },
    { name: 'The answer is no box', in: { boxes: [12, 20, 28] }, breaks: 'Trying only numbers that stand in the list. 4 bags are the best here, and no box holds 4 beads.', catches: ['Only tries sizes that occur'] },
    { name: 'Four boxes, one bag', in: { boxes: [1, 8, 27, 25] }, breaks: 'Beginning the search at 2, or a count that is never set when nothing is shared. All 6 pairs give one bag.' },
    { name: 'A thousand boxes', size: 1000, make: 'random', breaks: 'Comparing each box only with the next larger one. The best pair is seldom next to each other.', catches: ['Only neighbours in sorted order'] },
    { name: 'All numbers of the upper half', size: 500000, make: (r, n) => ({ boxes: range(LARGEST + 1 - n, LARGEST + 1) }), want: () => [333333, 1], breaks: 'Going through all pairs. Also the divisors of each box take long here: up to 1,000 tries for each of them.', catches: ['every-pair', 'divisors-of-each: python', 'Only neighbours in sorted order'], near: ['divisors-of-each: js, java, cpp'] },
    { name: 'All primes, and many single beads', size: 500000, make: (r, n) => { const primes = primesUpTo(LARGEST).slice(-Math.ceil(n / 5)); return { boxes: r.shuffle([...primes, ...Array(n - primes.length).fill(1)]) } }, want: ({ boxes }) => [1, two(boxes.length)], breaks: 'Counting the pairs in 32 bits. Every pair gives one bag, and there are almost 125 billion of them.', catches: ['every-pair', 'Counts the pairs in 32 bits'], near: ['divisors-of-each'] },
    { name: 'All boxes are equally full', size: 500000, make: (r, n) => ({ boxes: Array(n).fill(LARGEST) }), want: ({ boxes }) => [LARGEST, two(boxes.length)], breaks: 'A set instead of counts, and a product of 500,000 and 499,999 in an `int`.', catches: ['every-pair', 'divisors-of-each: python', 'Looks at each size once', 'Counts the pairs in 32 bits'], near: ['divisors-of-each: js, java, cpp'] },
    { name: 'One large prime, very often', size: 500000, make: (r, n) => ({ boxes: r.shuffle([...Array(n >> 1).fill(999983), ...range(1, n - (n >> 1) + 1)]) }), breaks: 'Counting one pair for the two sizes that were found. A quarter of a million boxes hold 999,983 beads.', catches: ['every-pair', 'Counts one pair only', 'Counts the pairs in 32 bits'], near: ['divisors-of-each'] },
    { name: 'Very many boxes, by chance', size: 500000, make: 'random', breaks: 'Looking at each pair. Even with a billion pairs in a second that is more than two minutes.', catches: ['every-pair', 'divisors-of-each: python'], near: ['divisors-of-each: js, java, cpp'] },
  ],
  random: (r, size) => {
    if (!size) { const f = r.int(1, 6); return { boxes: r.list(r.int(2, 7), () => (r.chance(0.6) ? f * r.int(1, Math.floor(48 / f)) : r.int(1, 48))) } }
    // No size twice, else the largest of them would end the search at once
    const taken = new Uint8Array(LARGEST + 1), boxes = []
    for (let i = 0; i < size; i++) { let x = r.int(1, LARGEST); while (taken[x]) x = x === LARGEST ? 1 : x + 1; taken[x] = 1; boxes.push(x) }
    return { boxes }
  },
  worst: (n) => ({ boxes: range(LARGEST + 1 - n, LARGEST + 1) }),
  approaches: [{ code: { js: `
function mostBags(boxes) {
  const top = boxes.reduce((a, b) => Math.max(a, b));
  const count = new Array(top + 1).fill(0);
  for (const x of boxes) {
    count[x]++;                          //@ count
  }
  for (let d = top; d >= 1; d--) {
    let n = 0;
    for (let m = d; m <= top; m += d) {  //@ jump
      n += count[m];                     //@ jump
    }
    if (n > 1) {                         //@ found
      return [d, n * (n - 1) / 2];       //@ pairs
    }
  }
}
` } }],
}
