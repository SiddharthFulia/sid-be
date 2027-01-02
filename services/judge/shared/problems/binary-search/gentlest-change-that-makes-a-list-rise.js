// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['greedy', 'arrays'],
  call: {
    name: 'gentlestChange',
    takes: { stamps: { type: 'int[]', label: 'Time stamps in seconds', min: 0, max: 1000000000, least: 1, upTo: 200000, most: 7 } },
    gives: 'int',
  },
  examples: [
    { in: { stamps: [4, 9, 6, 7, 3, 10] }, out: 5, why: 'With 5 seconds it works: 3, 4, 5, 6, 8, 10. The 9 goes back by 5 and the 3 goes on by 5. With 4 seconds the 9 could not come below 5, so the 3 would have to become 8 or more, and that is 5 away.' },
    { in: { stamps: [6, 6, 6, 6] }, out: 2, why: '4, 5, 6, 7 moves the first one by 2. With one second each, only the times 5, 6 and 7 are there for four photos.' },
    { in: { stamps: [1, 2, 9] }, out: 0, why: 'These stamps rise as they are.' },
  ],
  hidden: [
    { name: 'A single photo', in: { stamps: [7] }, breaks: 'Reading the stamp of a second photo. There is only one, and it is in order by itself.' },
    { name: 'The same stamp five times', in: { stamps: [6, 6, 6, 6, 6] }, breaks: 'Comparing each photo only with the one before it. Every step asks for one second, but together they ask for four.', catches: ['Compares only neighbours', 'Lets two stamps be equal'] },
    { name: 'Two photos changed places', in: { stamps: [8, 6] }, breaks: 'Rounding the half down. The gap to close is 3, and two stamps that move by 1 each close only 2 of it.', catches: ['Rounds the half down', 'Lets two stamps be equal', 'Moves stamps only forwards'] },
    { name: 'The first one has to move', in: { stamps: [5, 3] }, breaks: 'Leaving the first stamp where it is. Then the second one has to move by 3, but 3 and 4 need only 2.', catches: ['Leaves the first stamp alone', 'Moves stamps only forwards'] },
    { name: 'Three zeros', in: { stamps: [0, 0, 0] }, breaks: 'Not daring to go below 0. With -1, 0 and 1 a single second is enough.', catches: ['Never goes below 0', 'Moves stamps only forwards'] },
    { name: 'Five photos close to zero', in: { stamps: [1, 0, 2, 1, 0] }, breaks: 'Stopping at 0 on the way back. Then the last photo has to get to 4, but from -2 to 2 nobody moves by more than 3.', catches: ['Never goes below 0', 'Compares only neighbours'] },
    { name: 'Down in small steps', in: { stamps: [10, 12, 11, 8, 9, 7] }, breaks: 'Looking for the largest fall between two neighbours. That is 3, while the 12 and the 7 are far apart.', catches: ['Compares only neighbours', 'Rounds the half down'] },
    { name: 'A large stamp near the start', in: { stamps: [3, 14, 5, 6, 7, 8] }, breaks: 'Pushing all others behind the 14. It is better when it comes down halfway.', catches: ['Moves stamps only forwards'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Trying x = 0, 1, 2 and so on. The answer is close to half a billion.', catches: ['one-after-the-other', 'Moves stamps only forwards'] },
    { name: 'Largest size, backwards', size: 200000, make: (r, n) => ({ stamps: range(0, n).map((i) => Math.round((1000000000 * (n - 1 - i)) / (n - 1))) }), want: ({ stamps }) => Math.ceil((1000000000 + stamps.length - 1) / 2), breaks: 'Looking at neighbours. Each of them is only 5,000 later than the next, but the first and the last are a billion apart.', catches: ['one-after-the-other', 'Compares only neighbours'] },
    { name: 'Largest size, all the same', size: 200000, make: 'worst', want: ({ stamps }) => Math.ceil((stamps.length - 1) / 2), breaks: 'Seeing no fall and returning 0. All stamps are 0 and must spread over 200,000 different seconds, half of them below it.', catches: ['one-after-the-other', 'Lets two stamps be equal', 'Compares only neighbours', 'Never goes below 0'] },
    { name: 'Largest size, the last one is early', size: 200000, make: (r, n) => ({ stamps: [...range(0, n - 1).map((i) => 2 * i + r.int(0, 1)), 0] }), breaks: 'Stopping before the last photo. All others rise, and only this one has to come from far behind.', catches: ['one-after-the-other', 'Lets two stamps be equal'] },
  ],
  random: (r, n = r.int(1, 7)) => ({ stamps: r.ints(n, 0, n > 8 ? 1000000000 : r.pick([3, 9, 30])) }),
  worst: (n) => ({ stamps: Array(n).fill(0) }),
  approaches: [{ code: { js: `
function gentlestChange(stamps) {
  let highest = stamps[0], fall = 0;       //@ begin
  for (let i = 0; i < stamps.length; i++) {
    const level = stamps[i] - i;           //@ level
    highest = Math.max(highest, level);    //@ highest
    fall = Math.max(fall, highest - level);   //@ fall
  }
  return Math.floor((fall + 1) / 2);       //@ half
}
` } }],
}
