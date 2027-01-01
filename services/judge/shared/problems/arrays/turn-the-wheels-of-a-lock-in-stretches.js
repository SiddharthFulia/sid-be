// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'very hard',
  sections: ['greedy'],
  call: {
    name: 'fewestMoves',
    takes: {
      now: { type: 'string', label: 'Digits now', letters: '0-9', lettersSay: 'only digits from 0 to 9', least: 1, upTo: 100000, most: 6 },
      goal: { type: 'string', label: 'Digits that open it', letters: '0-9', lettersSay: 'only digits from 0 to 9', least: 1, upTo: 100000, most: 6 },
    },
    gives: 'int',
    valid: ({ now, goal }) => (now.length === goal.length ? undefined : 'Both rows need the same number of digits.'),
  },
  examples: [
    { in: { now: '38491', goal: '52090' }, out: 7, why: 'The wheels turn by +2, +4, +6, 0 and −1. Two moves take the first three wheels, two the second and third, two the third alone, and one turns the last wheel back. Turning the third wheel by −4 looks shorter, but needs 9 moves in all.' },
    { in: { now: '2222', goal: '1111' }, out: 1, why: 'All four wheels stand side by side and turn back by one digit together.' },
    { in: { now: '905', goal: '015' }, out: 1, why: 'The 9 becomes 0 and the 0 becomes 1, both by one digit forward.' },
  ],
  hidden: [
    { name: 'One wheel from 0 to 9', in: { now: '0', goal: '9' }, breaks: 'Turning only forward. One digit back is enough here.', catches: ['Turns only forward'] },
    { name: 'One wheel half way round', in: { now: '3', goal: '8' }, breaks: 'Stopping at the last wheel. The turn has to end behind it, and without that step the sum of all steps is no multiple of 10.', catches: ['Forgets the place behind the last wheel'] },
    { name: 'All wheels by the same', in: { now: '137905', goal: '460238' }, breaks: 'Counting the moves of each wheel on its own. Here three moves turn all six together.', catches: ['Turns each wheel on its own'] },
    { name: 'The last wheel only', in: { now: '44444', goal: '44440' }, breaks: 'The same mistake in a longer row: the only stretch begins and ends at the last wheel.', catches: ['Forgets the place behind the last wheel'] },
    { name: 'The longer way round is better', in: { now: '0000', goal: '4664' }, breaks: 'Turning each wheel the shorter way first. 4, 6, 6, 4 forward needs 6 moves, 4 forward and 4 back needs 8.', catches: ['Takes the shorter way for each wheel'] },
    { name: 'More than a full round', in: { now: '000000', goal: '482840' }, breaks: 'Allowing a wheel at most 9 digits in one direction. The third one is best turned by 12, which shows 2.', catches: ['Turns only forward', 'Takes the shorter way for each wheel'] },
    { name: 'Steps that do not come level', in: { now: '0000', goal: '3690' }, breaks: 'Taking the smaller way for every step and halving the sum. Then the ups and downs do not match, and no set of moves fits them.', catches: ['Halves the sum of the smaller steps'] },
    { name: 'Nothing to do', in: { now: '7300', goal: '7300' }, breaks: 'Code that always makes at least one move, or stumbles over a sum of 0.' },
    { name: 'Largest size, every second wheel by 5', size: 100000, make: (r, n) => ({ now: '0'.repeat(n), goal: '50'.repeat(n / 2) }), want: ({ now }) => (now.length / 2) * 5, breaks: 'A table over all rounds: 100,000 wheels times 100,000 rounds.', catches: ['every-turn'] },
    { name: 'Largest size, 20,000 rounds deep', size: 100000, make: (r, n) => { let need = 0; return { now: '0'.repeat(n), goal: Array.from({ length: n }, (_, i) => (need = (need + (i < n / 2 ? 6 : 4)) % 10)).join('') } }, want: ({ now }) => now.length * 2, breaks: 'Any limit on how far a wheel may turn. The one in the middle goes 200,000 digits back.', catches: ['Takes the shorter way for each wheel', 'every-turn'] },
    { name: 'Largest size, digits by chance', size: 100000, make: 'random', breaks: 'Any choice that looks at one wheel alone. All ten digits stand side by side thousands of times, in every mixture.', catches: ['Takes the shorter way for each wheel', 'Turns only forward', 'every-turn'] },
  ],
  random: (r, n = r.int(1, 6)) => ({ now: r.word(n, '0123456789'), goal: r.word(n, '0123456789') }),
  worst: (n) => ({ now: '0'.repeat(n), goal: Array.from({ length: n }, (_, i) => (i * 7 + 3) % 10).join('') }),
  approaches: [{ code: { js: `
function fewestMoves(now, goal) {
  const count = new Array(10).fill(0);                           //@ begin
  let before = 0, sum = 0, moves = 0;
  for (let i = 0; i <= now.length; i++) {
    const need = i < now.length ? (Number(goal[i]) - Number(now[i]) + 10) % 10 : 0;
    const step = (need - before + 10) % 10;
    count[step]++;                                               //@ count close
    sum += step;
    before = need;
  }
  let back = sum / 10;                                           //@ back
  for (let s = 9; s > 0; s--) {
    const gone = Math.min(back, count[s]);                       //@ take
    back -= gone;                                                //@ take
    moves += s * (count[s] - gone);                              //@ add
  }
  return moves;                                                  //@ end
}
` } }],
}
