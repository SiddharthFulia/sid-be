// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['number-theory'],
  call: {
    name: 'numberOfTheMachine',
    takes: {
      factors: { type: 'int[]', label: 'Factors, for the last one first', min: 0, max: 9999, least: 1, upTo: 600, most: 3 },
      first: { type: 'int[]', label: 'The first numbers', min: 0, max: 9999, least: 1, upTo: 600, most: 3 },
      place: { type: 'int', label: 'Place, counted from 0', min: 0, max: 1000000000, most: 11 },
    },
    gives: 'int',
    valid: ({ factors, first }) => (factors.length === first.length ? undefined : 'There have to be as many first numbers as factors.'),
  },
  examples: [
    { in: { factors: [1, 2], first: [3, 1], place: 7 }, out: 169, why: 'The third number is 1 · 1 + 2 · 3 = 7, the next one 1 · 7 + 2 · 1 = 9. It goes on with 23, 41, 87 and 169, which stands at place 7.' },
    { in: { factors: [30], first: [7], place: 4 }, out: 0, why: 'With one factor it is 7 · 30 · 30 · 30 · 30 = 5,670,000. The last four digits are all 0.' },
    { in: { factors: [0, 1, 1], first: [5, 2, 4], place: 6 }, out: 13, why: 'The last number does not count, its factor is 0. Behind 5, 2, 4 come 2 + 5 = 7, then 4 + 2 = 6, 7 + 4 = 11 and 6 + 7 = 13.' },
    { in: { factors: [8, 3], first: [9, 6], place: 0 }, out: 9, why: 'Place 0 is the first of the given numbers. Nothing has to be worked out.' },
  ],
  hidden: [
    { name: 'The last of the given numbers', in: { factors: [4, 7, 1], first: [2, 8, 5], place: 2 }, breaks: 'Counting the places from 1, or using the rule at least once. Place 2 is still one of the given numbers.', catches: ['Counts the places from 1'] },
    { name: 'The first one the rule makes', in: { factors: [5, 1, 3], first: [1, 0, 2], place: 3 }, breaks: 'Giving the first factor to the oldest number. It belongs to the last one: 5 · 2 + 1 · 0 + 3 · 1 = 13.', catches: ['Gives the first factor to the oldest number', 'Counts the places from 1'] },
    { name: 'A single factor', in: { factors: [17], first: [9999], place: 1000 }, breaks: 'Code that always looks back at two numbers or more.', catches: ['Counts the places from 1'] },
    { name: 'The same number twice at the start', in: { factors: [1, 1], first: [6, 6], place: 40 }, breaks: 'Believing that the row repeats as soon as one number comes again. The next one depends on both of the last two.', catches: ['Waits until one number comes again'] },
    { name: 'The oldest number does not count', in: { factors: [3, 2, 0], first: [7, 1, 4], place: 25 }, breaks: 'A last factor of 0. Whoever reads the factors backwards makes it the most important one.', catches: ['Gives the first factor to the oldest number'] },
    { name: 'Only the oldest one counts', in: { factors: [0, 0, 0, 1], first: [11, 22, 33, 44], place: 402 }, breaks: 'Mixing up the two ends of the list. The four numbers take turns here, and with the newest one instead of the oldest it would be 44 for ever.', catches: ['Gives the first factor to the oldest number', 'Counts the places from 1'] },
    { name: 'Forty times 9999', in: { factors: Array(40).fill(9999), first: Array(40).fill(9999), place: 81 }, breaks: 'Adding up in 32 bits. Forty products of 9999 and 9999 make nearly 4 billion.', catches: ['Adds up in 32 bits'] },
    { name: 'Fifty large factors', size: 50, make: (r, n) => { const k = Math.min(50, n); return { factors: r.ints(k, 6500, 9999), first: r.ints(k, 6500, 9999), place: 20000 } }, breaks: 'A repetition that is not one, and sums of more than 2 billion in 32 bits.', catches: ['Waits until one number comes again', 'Gives the first factor to the oldest number', 'Counts the places from 1', 'Adds up in 32 bits'] },
    { name: 'Most factors, not so far', size: 600, make: (r, n) => ({ factors: r.ints(n, 5000, 9999), first: r.ints(n, 5000, 9999), place: 4000 }), breaks: 'Multiplying tables although only 4,000 numbers have to be made. And 600 products need more than 32 bits.', catches: ['a-table-for-many-steps: python, js, java', 'Adds up in 32 bits', 'Counts the places from 1'], near: ['a-table-for-many-steps: cpp'] },
    { name: 'Forty factors, far away', size: 40, make: (r, n) => { const k = Math.min(40, n); return { factors: r.ints(k, 0, 9999), first: r.ints(k, 0, 9999), place: 1e9 - 1 } }, breaks: 'Making one number after the other. A billion of them with forty products each take minutes.', catches: ['one-after-the-other', 'Waits until one number comes again'] },
    { name: 'Most factors, a billion steps', size: 600, make: 'random', breaks: 'Tables of 600 by 600. Thirty times 216 million products are far too many.', catches: ['one-after-the-other', 'a-table-for-many-steps'] },
    { name: 'Most factors, all of them 9999', size: 600, make: (r, n) => ({ factors: Array(n).fill(9999), first: Array(n).fill(9999), place: 536870911 }), breaks: 'A place with nothing but ones in base two, where every halving has to keep the odd half.', catches: ['one-after-the-other', 'a-table-for-many-steps'] },
    { name: '600 numbers that take turns', size: 600, make: (r, n) => ({ factors: [...Array(n - 1).fill(0), 1], first: r.ints(n, 0, 9999), place: 1e9 }), want: ({ first, place }) => first[place % first.length], breaks: 'Losing the order of the places. The row repeats after 600 numbers, so the answer is one of those that were given.', catches: ['one-after-the-other', 'a-table-for-many-steps', 'Counts the places from 1'] },
  ],
  random: (r, n) => { const k = n ?? r.int(1, 3), top = n ? 9999 : r.pick([2, 4, 9]); return { factors: r.ints(k, 0, top), first: r.ints(k, 0, top), place: n ? 1e9 - r.int(0, 1e6) : r.int(0, 11) } },
  worst: (n) => ({ factors: range(0, n).map((i) => (i * 7919 + 13) % 10000), first: range(0, n).map((i) => (i * 104729 + 5) % 10000), place: 1e9 - 1 }),
  approaches: [{ code: { js: `
function numberOfTheMachine(factors, first, place) {
  let bottom = [1, ...factors.map((f) => -f)];   //@ bottom
  let top = everySecond(first, bottom, 0, 1).slice(0, first.length);   //@ top
  let n = place;
  while (n > 0) {
    const turned = bottom.map((b, i) => (i % 2 ? -b : b));   //@ turn
    top = everySecond(top, turned, n % 2, 2);   //@ thin
    bottom = everySecond(bottom, turned, 0, 2);   //@ thin
    n = Math.floor(n / 2);                     //@ halve
  }
  return ((top[0] % 10000) + 10000) % 10000;   //@ end
}

function everySecond(a, b, start, step) {
  const kept = [];
  for (let at = start; at < a.length + b.length - 1; at += step) {
    let total = 0;
    for (let i = Math.max(0, at - b.length + 1); i < a.length && i <= at; i++) {
      total += a[i] * b[at - i];
    }
    kept.push(total % 10000);
  }
  return kept;
}
` } }],
}
