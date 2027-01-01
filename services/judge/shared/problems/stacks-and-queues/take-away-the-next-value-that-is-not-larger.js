// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['arrays'],
  call: {
    name: 'offcuts',
    takes: { boards: { type: 'int[]', label: 'Lengths of the boards', min: 1, max: 1000000000, least: 1, upTo: 2000, most: 8 } },
    gives: 'int[]',
  },
  examples: [
    { in: { boards: [9, 5, 7, 7, 3, 4] }, out: [4, 2, 0, 4, 3, 4], why: 'The 9 is sawn down to 5 and the 5 to 3. The first 7 meets another 7, so nothing falls off. The second 7 loses 4. Behind the 3 and behind the 4 no board is short enough.' },
    { in: { boards: [4, 7, 9] }, out: [4, 7, 9], why: 'Every board further right is longer, so none of the three has a measure.' },
    { in: { boards: [5, 5, 5] }, out: [0, 0, 5], why: 'A board of the same length is a measure as well. Only the last one has nothing behind it.' },
  ],
  hidden: [
    { name: 'One board', in: { boards: [7] }, breaks: 'Code that always looks at a neighbour. There is none, so the whole 7 counts.' },
    { name: 'Two of the same length', in: { boards: [4, 4] }, breaks: 'Waiting for a board that is really shorter. The same length is a measure too, so nothing falls off the first one.', catches: ['Waits for a board that is really shorter'] },
    { name: 'Longer and longer', in: { boards: [1, 2, 4, 6, 8] }, breaks: 'Putting 0 or −1 where no measure is found. Here the whole length counts for every board.' },
    { name: 'Shorter and shorter', in: { boards: [9, 7, 4, 2] }, breaks: 'Measuring with a piece that is sawn already. For the 9 the full 7 counts, and not the 3 that falls off it.', catches: ['Measures with what has fallen off', 'Takes the shortest board behind'] },
    { name: 'The measure is far away', in: { boards: [6, 8, 9, 7, 5] }, breaks: 'Comparing each board only with its neighbour. The 6 has to pass three longer ones.', catches: ['Only looks at the direct neighbour'] },
    { name: 'One measure for all', in: { boards: [3, 5, 8, 9, 2] }, breaks: 'Settling only one waiting board when a short one comes. The 2 is the measure for all four.', catches: ['Only looks at the direct neighbour'] },
    { name: 'A shorter one behind the first', in: { boards: [9, 6, 1] }, breaks: 'Looking for the shortest board instead of the first one that fits. The 9 is sawn down to the 6 beside it, not to the 1 at the end.', catches: ['Takes the shortest board behind'] },
    { name: 'The same length further on', in: { boards: [6, 7, 6, 1] }, breaks: 'Passing a board of the same length because it is not shorter. The first 6 meets the other 6 long before the 1.', catches: ['Waits for a board that is really shorter'] },
    { name: 'Smallest and largest length', in: { boards: [1000000000, 1, 1000000000, 1000000000] }, breaks: 'A start value for “nothing found” that is a real length, such as a billion or 1.' },
    { name: 'Largest size, longer and longer', size: 2000, make: 'worst', breaks: 'Copying the rest of the row for each look. There are 2 million looks here, and such extra work for each one makes billions of steps.' },
    { name: 'Largest size, shorter and shorter', size: 2000, make: (r, n) => ({ boards: range(0, n).map((i) => 500000 * (n - i)) }), want: ({ boards }) => boards.map(() => 500000), breaks: 'Taking the shortest board as the measure, or one that is sawn already. Each step down is 500,000, so just that falls off everywhere.', catches: ['Takes the shortest board behind', 'Measures with what has fallen off'] },
    { name: 'Largest size, by chance', size: 2000, make: 'random', breaks: 'Anything that is right only for neighbours. For some boards the joiner has to look past hundreds of others.', catches: ['Only looks at the direct neighbour', 'Takes the shortest board behind'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ boards: r.ints(n, 1, n > 8 ? 1000000000 : r.pick([3, 9])) }),
  worst: (n) => ({ boards: range(0, n).map((i) => i + 1) }),
  approaches: [{ code: { js: `
function offcuts(boards) {
  const offcut = [...boards], waiting = [];                //@ begin
  for (let i = 0; i < boards.length; i++) {
    while (waiting.length && boards[waiting.at(-1)] >= boards[i]) {   //@ settle
      offcut[waiting.pop()] -= boards[i];                  //@ settle
    }
    waiting.push(i);                                       //@ wait
  }
  return offcut;                                           //@ end
}
` } }],
}
