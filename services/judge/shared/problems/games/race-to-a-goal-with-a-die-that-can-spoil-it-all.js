// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'very hard',
  sections: ['dp-advanced', 'numbers'],
  call: {
    name: 'winChance',
    takes: {
      goal: { type: 'int', label: 'Goal in cm', min: 1, max: 40, most: 10 },
      die: { type: 'int[]', label: 'Sides of the die', min: -1, max: 12, least: 1, upTo: 12, most: 8 },
      own: { type: 'int', label: 'Your tower', min: 0, max: 39, most: 9 },
      other: { type: 'int', label: 'Her tower', min: 0, max: 39, most: 9 },
    },
    gives: 'double',
    valid: ({ goal, die, own, other }) => (own >= goal || other >= goal ? 'Both towers are still lower than the goal.' : die.some((d) => d > 0) ? undefined : 'At least one side is a positive number.'),
  },
  examples: [
    { in: { goal: 6, die: [2, 0, 0, -1], own: 1, other: 0 }, out: 0.5347952995, why: 'After a first 2 it is right to stop with 2 cm in the bucket. That wins with a chance of 0.579, and throwing again with 0.575. If your sister had 4 cm already, throwing again would be right.' },
    { in: { goal: 2, die: [1, -1], own: 0, other: 0 }, out: 0.5714285714, why: 'Call the chance x. A wave comes at once in 1/2 of all games, or after a 1 in 1/4, and then you have 1 - x. In the last 1/4 you win. So x = 3/4 · (1 - x) + 1/4, and x is 4/7. Stopping after the first 1 would be worse.' },
    { in: { goal: 3, die: [0, 0, 2], own: 1, other: 2 }, out: 0.3333333333, why: 'The 2 wins. With a 0 your tower has 2 cm, but then every side wins for your sister: the 0 as well, because 1 cm is all she needs.' },
  ],
  hidden: [
    { name: 'A goal that only the wave can miss', in: { goal: 1, die: [0, -1, 3], own: 0, other: 0 }, breaks: 'Forgetting that the 1 cm left after a 0 can win. Here 0 and 3 both win, and the answer is 3/4.', catches: ['Takes one half for a new game', 'Treats the wave like a 0'] },
    { name: 'A die without a zero', in: { goal: 9, die: [1, 3, -1, 2], own: 0, other: 4 }, breaks: 'Being careful. Without a zero there is nothing to save by stopping, as the wave takes towers and bucket alike.', catches: ['Stops when the average says so', 'Always stops after one throw'] },
    { name: 'A die without a wave', in: { goal: 9, die: [2, 0, 0, 3], own: 2, other: 5 }, breaks: 'Dividing by zero. Without a wave the guess does not matter, and two guesses in a row are the same.', catches: ['Never stops', 'Returns the chance of a new game'] },
    { name: 'Most sides are waves', in: { goal: 3, die: [1, -1, -1, -1], own: 0, other: 0 }, breaks: 'Stopping the rounds as soon as the change is small. Here the guess jumps from one side of the truth to the other.', catches: ['Takes one half for a new game', 'Ends the rounds too early', 'The same one begins after the wave'] },
    { name: 'Nothing can go wrong', in: { goal: 7, die: [2], own: 0, other: 6 }, breaks: 'Dividing by zero, or a rounding error. You throw until you have won, so the chance is exactly 1.', catches: ['Always stops after one throw'] },
    { name: 'Far behind', in: { goal: 10, die: [2, 3, 0, 0, -1], own: 0, other: 9 }, breaks: 'Stopping at a fixed sum. Your sister wins with four of five sides, so you have to go on as long as you can.', catches: ['Stops when the average says so'] },
    { name: 'Far ahead', in: { goal: 10, die: [3, 0, 0, 0, -1], own: 5, other: 0 }, breaks: 'Throwing again with 3 cm in the bucket. With 8 cm against none it is better to let her throw.', catches: ['Never stops'] },
    { name: 'Small steps', in: { goal: 10, die: [1, 1, 0, -1], own: 2, other: 2 }, breaks: 'Counting equal sides only once. The 1 stands on two of the four sides, so it is twice as likely.', catches: ['Always stops after one throw', 'Returns the chance of a new game'] },
    { name: 'Highest goal by chance', size: 40, make: 'random', breaks: 'Following every game with its own branches. With a goal of 40 there are more courses of the game than anyone can count.', catches: ['Returns the chance of a new game'] },
    { name: 'Highest goal, many zeros', size: 40, make: (r, n) => ({ goal: n, die: [1, 1, 1, 2, 2, 2, 3, 3, 0, 0, 0, -1], own: n >> 2, other: n >> 1 }), breaks: 'Never stopping, or always stopping at once. With three zeros and small numbers a full bucket belongs onto the tower, an almost empty one does not.', catches: ['Never stops', 'Always stops after one throw', 'Stops when the average says so'] },
    { name: 'Highest goal, waves on half of the sides', size: 40, make: (r, n) => ({ goal: n, die: [1, 2, 3, 4, 5, 5, -1, -1, -1, -1, -1, -1], own: 0, other: 0 }), breaks: 'Putting the result in again until it stays. Each round comes only a little nearer, as a turn without a wave up to the goal is so rare.', catches: ['put-the-result-in-again', 'Takes one half for a new game', 'Ends the rounds too early'] },
    { name: 'Highest goal, eleven numbers', size: 40, make: 'worst', breaks: 'Filling the table more often than needed. Each round looks at 32,800 positions with eleven numbers each.', catches: ['Takes one half for a new game', 'Treats the wave like a 0'] },
  ],
  random: (r, n) => {
    const goal = n ? Math.min(40, n) : r.int(1, 8), many = n ? 12 : r.int(2, 6), waves = r.int(0, many >> 1), zeros = r.int(0, (many - waves) >> 1)
    return { goal, die: r.shuffle(upTo(many).map((i) => (i < waves ? -1 : i < waves + zeros ? 0 : r.int(1, n ? 12 : 4)))), own: r.int(0, goal - 1), other: r.int(0, goal - 1) }
  },
  worst: (n) => { const goal = Math.min(40, n); return { goal, die: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, -1], own: 0, other: goal >> 1 } },
  approaches: [{ code: { js: `
function fill(goal, die, x) {
  const adds = die.filter((d) => d > 0), sides = die.length;
  const zeros = die.filter((d) => d === 0).length, waves = sides - adds.length - zeros;
  const chance = Array.from({ length: goal }, () => new Array(goal).fill(0));
  for (let total = 2 * goal - 2; total >= 0; total--) {
    for (let a = Math.max(0, total - goal + 1); a <= Math.min(goal - 1, total); a++) {
      const b = total - a, room = goal - a;
      const tipped = room > 1 ? 1 - chance[b][a + 1] : 1;
      const fixed = zeros * tipped + waves * (1 - x);
      const best = new Array(goal + 12).fill(1);   // bucket k, 1 from the goal on
      const again = (k) => adds.reduce((sum, d) => sum + best[k + d], fixed) / sides;
      for (let k = room - 1; k > 0; k--) {
        best[k] = Math.max(again(k), 1 - chance[b][a + k]);
      }
      chance[a][b] = again(0);
    }
  }
  return chance;
}

function winChance(goal, die, own, other) {
  let x0 = 0.5;                                      //@ guess
  let y0 = fill(goal, die, x0)[0][0];                //@ guess
  let x = y0;                                        //@ second
  for (;;) {
    const chance = fill(goal, die, x);
    const y = chance[0][0];                          //@ out
    if (Math.abs(y - x) < 1e-9) return chance[own][other];   //@ end
    const slope = (y - y0) / (x - x0);               //@ line
    x0 = x;
    y0 = y;
    x += (y - x) / (1 - slope);                      //@ line
  }
}
` } }],
}
