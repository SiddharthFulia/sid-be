// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const LIMIT = 1000000000000
export default {
  level: 'hard',
  sections: ['greedy', 'graph-search'],
  call: {
    name: 'cheapestKeys',
    takes: {
      start: { type: 'long', label: 'Number at the start', min: 0, max: LIMIT, most: 30 },
      goal: { type: 'long', label: 'Goal', min: 0, max: LIMIT, most: 30 },
      twice: { type: 'int', label: 'Price for doubling', min: 1, max: 1000, most: 50 },
      up: { type: 'int', label: 'Price for plus 1', min: 1, max: 1000, most: 50 },
      down: { type: 'int', label: 'Price for minus 1', min: 1, max: 1000, most: 50 },
    },
    gives: 'long',
  },
  examples: [
    { in: { start: 5, goal: 17, twice: 2, up: 3, down: 1 }, out: 6, why: 'The display shows 5, 10, 9, 18, 17. Doubling twice costs 4, and taking 1 away twice costs 2.' },
    { in: { start: 6, goal: 13, twice: 8, up: 1, down: 4 }, out: 7, why: 'Here plus 1 is so cheap that seven times plus 1 costs less than a single doubling.' },
    { in: { start: 12, goal: 8, twice: 1, up: 2, down: 5 }, out: 20, why: 'Only the third key makes the number smaller, so it has to be pressed four times.' },
  ],
  hidden: [
    { name: 'Nothing to do', in: { start: 9, goal: 9, twice: 1, up: 1, down: 1 }, breaks: 'Going back from the goal without asking whether it is reached already. The answer is 0.' },
    { name: 'Down to zero', in: { start: 7, goal: 0, twice: 1, up: 1, down: 6 }, breaks: 'Taking the price of plus 1 for the way down. Seven times minus 1 costs 42.', catches: ['Pays for plus on the way down'] },
    { name: 'Begin at zero', in: { start: 0, goal: 6, twice: 3, up: 4, down: 1 }, breaks: 'Doubling the 0, which leads nowhere. First comes a plus 1, and 0, 1, 2, 3, 6 or 0, 1, 2, 4, 3, 6 is left to compare.', catches: ['Doubles as long as it fits'] },
    { name: 'Doubling is too expensive', in: { start: 11, goal: 24, twice: 50, up: 2, down: 2 }, breaks: 'Halving every even number without asking what the single steps would cost. 13 times plus 1 costs 26.', catches: ['Halves every even number'] },
    { name: 'Walk a little, then double', in: { start: 10, goal: 24, twice: 5, up: 2, down: 2 }, breaks: 'Comparing with single steps only at the goal. From 10 to 12 two steps are right, and then one doubling.', catches: ['Compares only at the goal', 'Halves every even number'] },
    { name: 'One step over the goal', in: { start: 4, goal: 15, twice: 1, up: 5, down: 1 }, breaks: 'Never going above the goal. 4, 8, 16 and back to 15 costs 3.', catches: ['Never steps back after doubling', 'Doubles as long as it fits'] },
    { name: 'The cheaper key is the wrong one', in: { start: 1, goal: 9, twice: 2, up: 3, down: 1 }, breaks: 'Choosing minus 1 at every odd number because it is cheaper. 1, 2, 4, 8, 9 costs 9, the ways through 10 cost more.', catches: ['Takes the cheaper key at odd numbers'] },
    { name: 'Start and goal side by side', in: { start: 15, goal: 16, twice: 1, up: 30, down: 2 }, breaks: 'Stopping as soon as the numbers fall below the start. Seven times down to 8 and one doubling costs 15.', catches: ['Doubles as long as it fits'] },
    { name: 'Largest goal, from zero', size: LIMIT, make: 'worst', breaks: 'A search that keeps a price for every number it has seen. There are far too many on the way.', catches: ['press-every-key', 'Doubles as long as it fits'] },
    { name: 'Largest numbers, all the way down', size: LIMIT, make: (r, n) => ({ start: n, goal: 0, twice: 1, up: 1, down: 1000 }), want: ({ start }) => start * 1000, breaks: 'Pressing minus 1 once for each number. The price is known without a single step: 10¹⁵ coins.', catches: ['press-every-key', 'Pays for plus on the way down'] },
    { name: 'Largest numbers, only walking', size: LIMIT, make: (r, n) => ({ start: Math.max(0, n - 299999), goal: n, twice: 1000, up: 1, down: 1000 }), want: ({ start, goal }) => goal - start, breaks: 'Halving the goal anyway. The start lies just below it, and 299,999 times plus 1 is the cheapest.', catches: ['Halves every even number'] },
    { name: 'Every second digit is a one', size: LIMIT, make: (r, n) => { let goal = 1; while (goal * 4 + 1 <= n) goal = goal * 4 + 1; return { start: 1, goal, twice: 7, up: 1000, down: 999 } }, breaks: 'Trying both neighbours of every odd number without remembering prices. Many of the ways meet again.', catches: ['press-every-key', 'Takes the cheaper key at odd numbers'] },
    { name: 'Large numbers, by chance', size: LIMIT, make: 'random', breaks: 'Every way whose work grows with the numbers and not with the number of their digits.', catches: ['press-every-key'] },
  ],
  random: (r, size) => {
    const most = size ? 1000 : r.pick([3, 9]), price = () => r.int(1, most), top = size ?? r.pick([8, 30])
    return { start: size ? r.int(0, Math.max(1, Math.floor(size / 1000))) : r.int(0, r.pick([3, top])), goal: size ? r.int(Math.floor(size / 2), size) : r.int(0, top), twice: price(), up: price(), down: price() }
  },
  worst: (n) => ({ start: 0, goal: n, twice: 1000, up: 1, down: 1 }),
  approaches: [{ code: { js: `
function cheapestKeys(start, goal, twice, up, down) {
  const walk = (x) => (x > start ? (x - start) * up : (start - x) * down);
  let low = goal, toLow = 0, toHigh = down;   //@ begin
  let best = walk(goal);                 //@ begin
  while (low > 0) {
    if (low % 2 === 0) {
      toLow = twice + Math.min(toLow, up + toHigh);   //@ even
      toHigh = twice + down + toHigh;    //@ even
    } else {
      toHigh = twice + Math.min(down + toLow, toHigh);   //@ odd
      toLow = twice + up + toLow;        //@ odd
    }
    low = Math.floor(low / 2);           //@ half
    best = Math.min(best, walk(low) + toLow, walk(low + 1) + toHigh);   //@ compare
  }
  return best;                           //@ end
}
` } }],
}
