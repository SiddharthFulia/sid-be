// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const lowest = (n) => { let s = 0; for (let i = 2; i <= n; i++) s += 31 - Math.clz32(i); return s }
const highest = (n) => (n * (n - 1)) / 2
export default {
  level: 'hard',
  sections: ['greedy'],
  call: {
    name: 'lineUp',
    takes: {
      n: { type: 'int', label: 'Dominoes', min: 1, max: 100000, most: 9 },
      seconds: { type: 'long', label: 'Sum of all falling times', min: 0, max: 10000000000, most: 40 },
    },
    gives: 'int[]',
  },
  examples: [
    { in: { n: 7, seconds: 12 }, out: [-1, 0, 0, 1, 1, 3, 3], why: 'Domino 0 knocks over 1 and 2, domino 1 then 3 and 4, and domino 3 then 5 and 6. They fall in the seconds 0, 1, 1, 2, 2, 3, 3, and that makes 12.' },
    { in: { n: 5, seconds: 5 }, out: [], why: 'Even if each one falls as early as possible, the seconds are 0, 1, 1, 2, 2. That is 6, so 5 cannot be reached.' },
    { in: { n: 4, seconds: 6 }, out: [-1, 0, 1, 2], why: 'One long line: 0 + 1 + 2 + 3 is 6.' },
  ],
  same(got, want, { n, seconds }) {
    if (seconds < lowest(n) || seconds > highest(n)) return Array.isArray(got) && got.length === 0
    if (!Array.isArray(got) || got.length !== n || got[0] !== -1) return false
    const next = Array.from({ length: n }, () => [])
    for (let i = 1; i < n; i++) { if (!Number.isInteger(got[i]) || got[i] < 0 || got[i] >= n || next[got[i]].push(i) > 2) return false }
    let total = 0, fallen = 0
    for (let row = [0], t = 0; row.length; t++) { total += t * row.length; fallen += row.length; row = row.flatMap((i) => next[i]) }
    return fallen === n && total === seconds
  },
  hidden: [
    { name: 'One domino', in: { n: 1, seconds: 0 }, breaks: 'Counting the first second as 1. The only domino falls in second 0, and the sum is 0.', catches: ['Counts from second 1'] },
    { name: 'One domino, one second', in: { n: 1, seconds: 1 }, breaks: 'Returning a line-up for every sum. With a single domino the sum is always 0.' },
    { name: 'As early as possible', in: { n: 6, seconds: 8 }, breaks: 'Letting a domino knock over a third one. Here second 1 has only two places and second 2 the other three.', catches: ['Lets one knock over three'] },
    { name: 'Nobody can fall that early', in: { n: 6, seconds: 7 }, breaks: 'Returning the line-up with the smallest sum when even that is too large. It has 8.', catches: ['Takes the earliest line-up if the sum is too small', 'Lets one knock over three'] },
    { name: 'One line', in: { n: 5, seconds: 10 }, breaks: 'Always knocking over two. Only one line of five reaches this sum.' },
    { name: 'One more than a line', in: { n: 5, seconds: 11 }, breaks: 'Forgetting that there is a largest sum. Nobody can fall later than in second 4.' },
    { name: 'One less than a line', in: { n: 5, seconds: 9 }, breaks: 'Moving the last domino as far forward as possible. It may fall just one second earlier here.', catches: ['Always jumps to the first free second'] },
    { name: 'Two long jumps and a short one', in: { n: 8, seconds: 17 }, breaks: 'Giving up when a whole jump is too far. After the first two only 1 second is left to save.', catches: ['Always jumps to the first free second'] },
    { name: 'Largest sum there is', in: { n: 100000, seconds: 10000000000 }, want: () => [], breaks: 'Starting to build before looking at the largest sum. Even one line of 100,000 has only half of it.' },
    { name: 'Largest size, smallest sum', size: 100000, make: (r, n) => ({ n, seconds: lowest(n) }), breaks: 'Moving every domino second by second. Together that is almost 5 billion seconds to save.', catches: ['second-by-second', 'Lets one knock over three', 'Adds up in 32 bits'] },
    { name: 'Largest size, one too few', size: 100000, make: (r, n) => ({ n, seconds: lowest(n) - 1 }), want: () => [], breaks: 'Searching for a line-up that does not exist. Each second is full, and the sum is still one too large.', catches: ['second-by-second', 'Takes the earliest line-up if the sum is too small'] },
    { name: 'Largest size, one line', size: 100000, make: (r, n) => ({ n, seconds: highest(n) }), breaks: 'Adding up in 32 bits. The sum is 4,999,950,000, and a number of 32 bits ends at 2,147,483,647.', catches: ['Adds up in 32 bits'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => ({ n, seconds: r.int(lowest(n), Math.min(highest(n), lowest(n) * 20)) }), breaks: 'Small mistakes when the last jump ends between two seconds that are in use.', catches: ['second-by-second', 'Always jumps to the first free second', 'Adds up in 32 bits'] },
  ],
  random(r, n) {
    const many = n ?? r.int(1, 9), low = lowest(many), high = highest(many)
    return { n: many, seconds: n || r.chance(0.85) ? r.int(low, high) : Math.max(0, r.pick([low - 1, low - 2, high + 1, high + 2])) }
  },
  worst: (n) => ({ n, seconds: lowest(n) }),
  approaches: [{ code: { js: `
function lineUp(n, seconds) {
  const many = new Array(n).fill(1);                         //@ line
  let total = (n * (n - 1)) / 2, last = n - 1, free = 1;     //@ line
  if (seconds > total) return [];                            //@ large
  while (total > seconds) {                                  //@ check
    while (many[free] === 2 * many[free - 1]) free++;        //@ free
    if (free >= last) return [];                             //@ small
    const goal = Math.max(free, last - (total - seconds));   //@ goal
    many[last]--;                                            //@ move
    many[goal]++;                                            //@ move
    total -= last - goal;                                    //@ move
    last--;
  }
  const before = [-1];
  let first = 0;
  for (let t = 1; t < n; t++) {
    const start = before.length;
    for (let k = 0; k < many[t]; k++) {
      before.push(first + (k >> 1));                         //@ join
    }
    first = start;
  }
  return before;
}
` } }],
}
