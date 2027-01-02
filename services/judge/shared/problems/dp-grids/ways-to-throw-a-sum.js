// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'waysToThrow',
    takes: {
      dice: { type: 'int', label: 'Number of dice', min: 1, max: 60, most: 4 },
      sides: { type: 'int', label: 'Faces of each die', min: 1, max: 60, most: 6 },
      sum: { type: 'int', label: 'Total to throw', min: 1, max: 3600, most: 14 },
    },
    gives: 'int',
  },
  examples: [
    { in: { dice: 3, sides: 4, sum: 6 }, out: 10, why: '1, 1 and 4 can lie in 3 orders, 1, 2 and 3 in 6 orders, and 2, 2 and 2 in one. That makes 3 + 6 + 1 = 10 throws.' },
    { in: { dice: 2, sides: 6, sum: 9 }, out: 4, why: '3 + 6, 4 + 5, 5 + 4 and 6 + 3. There is no throw with a 7 or an 8.' },
    { in: { dice: 2, sides: 6, sum: 13 }, out: 0, why: 'Two dice with six faces show 12 at most.' },
    { in: { dice: 1, sides: 6, sum: 4 }, out: 1, why: 'A single die has to show the 4 itself.' },
  ],
  hidden: [
    { name: 'A die with a single face', in: { dice: 1, sides: 1, sum: 1 }, breaks: 'Code that gives each die one face too few.', catches: ['Gives each die one face too few'] },
    { name: 'The smallest total', in: { dice: 4, sides: 6, sum: 4 }, breaks: 'Code that also counts throws in which some dice are left out.', catches: ['Also counts throws in which some dice are left out'] },
    { name: 'The largest total', in: { dice: 2, sides: 5, sum: 10 }, breaks: 'Code that never lets anything fall out of the window.', catches: ['Never lets anything fall out of the window', 'Gives each die one face too few'] },
    { name: 'Too few for all dice', in: { dice: 4, sides: 3, sum: 3 }, breaks: 'Code that also counts throws in which some dice are left out.', catches: ['Also counts throws in which some dice are left out'] },
    { name: 'One more than the largest', in: { dice: 3, sides: 2, sum: 7 }, breaks: 'Code that never lets anything fall out of the window.', catches: ['Never lets anything fall out of the window'] },
    { name: 'In the middle', in: { dice: 4, sides: 3, sum: 8 }, breaks: 'Code that counts the same faces in another order only once.', catches: ['Counts the same faces in another order only once', 'Also counts throws in which some dice are left out', 'Never lets anything fall out of the window', 'Gives each die one face too few'] },
    { name: 'Two dice, total 7', in: { dice: 2, sides: 6, sum: 7 }, breaks: 'Code that counts the same faces in another order only once, or that gives each die one face too few.', catches: ['Counts the same faces in another order only once', 'Gives each die one face too few'] },
    { name: 'One above the number of faces', in: { dice: 2, sides: 6, sum: 8 }, breaks: 'Code that counts the same faces in another order only once, or that never lets anything fall out of the window.', catches: ['Counts the same faces in another order only once', 'Never lets anything fall out of the window', 'Gives each die one face too few'] },
    { name: 'Coins with 1 and 2', in: { dice: 8, sides: 2, sum: 12 }, breaks: 'Code that also counts throws in which some dice are left out, or that gives each die one face too few.', catches: ['Counts the same faces in another order only once', 'Also counts throws in which some dice are left out', 'Never lets anything fall out of the window', 'Gives each die one face too few'] },
    { name: 'Random, size 60', size: 60, make: 'random', breaks: 'Ways that are right but too slow. “Go through every throw” runs out of time here.', catches: ['every-throw', 'Counts the same faces in another order only once', 'Also counts throws in which some dice are left out', 'Never lets anything fall out of the window', 'Gives each die one face too few'] },
    { name: 'Hardest, size 60', size: 60, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Go through every throw” runs out of time here.', catches: ['every-throw', 'Counts the same faces in another order only once', 'Never lets anything fall out of the window', 'Gives each die one face too few'] },
  ],
  random: (r, n) => {
    const dice = n ?? r.int(1, 4), sides = n ?? r.int(1, 6)
    return { dice, sides, sum: Math.max(1, Math.min(n ? 3600 : 14, Math.round((dice * (sides + 1)) / 2) + r.int(-dice, dice))) }
  },
  worst: (n) => ({ dice: n, sides: n, sum: n * n }),
  approaches: [{ code: { js: `
function waysToThrow(dice, sides, sum) {
  const MOD = 1000000007;
  let ways = new Array(sum + 1).fill(0);
  ways[0] = 1;                                       //@ begin
  for (let d = 1; d <= dice; d++) {
    const above = ways;
    let window = 0;                                  //@ row
    ways = [0];
    for (let s = 1; s <= sum; s++) {
      window += above[s - 1];                        //@ come
      if (s > sides) window -= above[s - 1 - sides]; //@ leave
      ways.push(window % MOD);
    }
  }
  return ways[sum];                                  //@ end
}
` } }],
}
