// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['dp-advanced'],
  call: {
    name: 'chanceToWin',
    takes: {
      goal: { type: 'int', label: 'Points to win', min: 1, max: 100, most: 6 },
      sides: { type: 'int', label: 'Sides of the die', min: 2, max: 20, most: 20 },
      own: { type: 'int', label: 'Your points', min: 0, max: 99, most: 5 },
      other: { type: 'int', label: 'Points of the other one', min: 0, max: 99, most: 5 },
    },
    gives: 'double',
    valid: ({ goal, own, other }) => (own >= goal || other >= goal ? 'Nobody may have reached the goal yet.' : undefined),
  },
  examples: [
    { in: { goal: 6, sides: 2, own: 0, other: 4 }, out: 2 / 9, why: 'The other one needs a single 2. So you do not stop before you have 6 points, which takes three good throws. Your chance is 2/9 = 0.222…' },
    { in: { goal: 2, sides: 6, own: 0, other: 0 }, out: 6 / 7, why: 'Any number but 1 wins at once. After a 1 the other one is in your place, so p = 5/6 + 1/6 · (1 − p). That gives p = 6/7 = 0.857…' },
    { in: { goal: 6, sides: 2, own: 0, other: 0 }, out: 6 / 11, why: 'Here you do stop when the sum is 4, because the other one still has nothing. Who begins has the better chance: 6/11 = 0.545…' },
  ],
  hidden: [
    { name: 'One point is enough', in: { goal: 1, sides: 2, own: 0, other: 0 }, breaks: 'Counting a 1 as a point. Also here it only ends the turn, so the 2 decides and the chance is 2/3.' },
    { name: 'Both need one good throw', in: { goal: 5, sides: 4, own: 4, other: 3 }, breaks: 'Taking one half for the chance after a 1. The other one is in the same place as you were, and that is worth 4/5.' },
    { name: 'You are far ahead', in: { goal: 6, sides: 2, own: 4, other: 0 }, breaks: 'Forgetting to exchange the scores when the turn goes over. Then the other one seems to have your points.', catches: ['Does not exchange the scores'] },
    { name: 'The other one is nearly there', in: { goal: 6, sides: 2, own: 0, other: 5 }, breaks: 'Saving points too early. They are worth little when the other one wins with the next good throw.', catches: ['Stops when a throw brings nothing on average'] },
    { name: 'Stopping just before the goal', in: { goal: 5, sides: 2, own: 0, other: 0 }, breaks: 'Throwing until the goal is reached. With a sum of 4 it is better to stop here, although one point is missing.', catches: ['Never stops'] },
    { name: 'A 1 on the first throw or later', in: { goal: 6, sides: 3, own: 1, other: 2 }, breaks: 'Saving the sum although a 1 came. Only what was saved in earlier turns stays.', catches: ['Keeps the sum after a 1'] },
    { name: 'A longer game with three sides', size: 20, make: (r, n) => ({ goal: n, sides: 3, own: 2, other: 0 }), breaks: 'Solving the equations once and going on. With the new chances another choice is better at some sums, so they have to be solved again.', catches: ['Solves the equations only once', 'Never stops'] },
    { name: 'Highest goal, six sides', size: 100, make: (r, n) => ({ goal: n, sides: 6, own: 0, other: 0 }), breaks: 'Going through all positions until nothing changes. That takes hundreds of rounds with half a million positions each.', catches: ['sweep-until-nothing-changes: python', 'Stops when a throw brings nothing on average', 'Never stops'], near: ['sweep-until-nothing-changes: js, java, cpp'] },
    { name: 'Highest goal, a coin', size: 100, make: (r, n) => ({ goal: n, sides: 2, own: 0, other: 0 }), breaks: 'Ending the rounds too early. With a coin a turn often brings nothing, so the chances settle slowly.', catches: ['sweep-until-nothing-changes: python', 'Solves the equations only once'], near: ['sweep-until-nothing-changes: js, java, cpp'] },
    { name: 'Most sides, one just before the goal', size: 100, make: (r, n) => ({ goal: n, sides: 20, own: 0, other: n - 1 }), breaks: 'Stopping at all. The other one wins with almost any throw, and with 20 sides each position has 20 cases to add up.', catches: ['sweep-until-nothing-changes: python'], near: ['sweep-until-nothing-changes: js, java, cpp'] },
    { name: 'Far ahead with the highest goal', size: 100, make: (r, n) => ({ goal: n, sides: 6, own: Math.floor(n * 0.7), other: Math.floor(n * 0.2) }), breaks: 'Stopping at 20 in any case. With 70 against 20 points it already pays to stop sooner, and the chance changes with it.', catches: ['Stops when a throw brings nothing on average', 'sweep-until-nothing-changes: python'], near: ['sweep-until-nothing-changes: js, java, cpp'] },
  ],
  random: (r, n) => {
    const goal = n ?? r.int(1, 6)
    return { goal, sides: n ? 6 : r.pick([2, 2, 2, 3, 4, 6]), own: r.int(0, goal - 1), other: r.int(0, goal - 1) }
  },
  worst: (n) => ({ goal: n, sides: 6, own: 0, other: 0 }),
  approaches: [{ code: { js: `
function chanceToWin(goal, sides, own, other) {
  const start = Array.from({ length: goal }, () => Array(goal).fill(0));   //@ begin
  // The chance with i against j, and how it changes with back
  function turn(i, j, back) {
    const value = new Float64Array(goal - i + sides).fill(1);
    const slope = new Float64Array(goal - i + sides);
    let others = sides - back, slopes = -1;
    for (let k = goal - i - 1; k >= 0; k--) {
      value[k] = others / sides;
      slope[k] = slopes / sides;
      if (k > 0 && 1 - start[j][i + k] > value[k]) {
        value[k] = 1 - start[j][i + k];
        slope[k] = 0;
      }
      others += value[k + 1] - value[k + sides];
      slopes += slope[k + 1] - slope[k + sides];
    }
    return [value[0], slope[0]];
  }
  for (let total = 2 * goal - 2; total >= own + other; total--) {
    for (let i = Math.max(0, total - goal + 1); 2 * i <= total; i++) {
      const j = total - i;
      let a = 0.5, b = 0.5, change = 1;
      while (change > 1e-12) {
        const [valueA, slopeA] = turn(i, j, b);      //@ lines
        const [valueB, slopeB] = turn(j, i, a);      //@ lines
        const newA = (valueA + slopeA * (valueB - slopeB * a - b)) / (1 - slopeA * slopeB);   //@ solve
        const newB = valueB + slopeB * (newA - a);   //@ solve
        change = Math.abs(newA - a) + Math.abs(newB - b);
        a = newA;
        b = newB;
      }
      start[i][j] = a;                               //@ keep
      start[j][i] = b;                               //@ keep
    }
  }
  return start[own][other];                          //@ end
}
` } }],
}
