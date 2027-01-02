// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const sidesOf = (r, n, least, most) => upTo(n).map(() => r.int(least, most))
export default {
  level: 'easy',
  sections: ['number-theory', 'dp-advanced'],
  call: {
    name: 'casesWon',
    takes: {
      first: { type: 'int[]', label: 'Sides of the first die', min: -1000000, max: 1000000, least: 1, upTo: 1000, most: 6 },
      second: { type: 'int[]', label: 'Sides of the second die', min: -1000000, max: 1000000, least: 1, upTo: 1000, most: 6 },
    },
    gives: 'int[]',
  },
  examples: [
    { in: { first: [3, 11, 2, 3], second: [3, 4, 3] }, out: [3, 5], why: 'The 11 wins all its 3 cases. The 2 loses all 3, and each 3 loses to the 4. The other 4 of the 12 cases are draws. So the second die wins more often, although the first has the higher average.' },
    { in: { first: [6, 1], second: [5, 2, 8, 3, 1] }, out: [4, 5], why: 'The 6 beats 5, 2, 3 and 1 and loses to the 8. The 1 loses 4 times and is level with the other 1.' },
    { in: { first: [7, 7], second: [7] }, out: [0, 0], why: 'Both cases are draws, so nobody wins any.' },
  ],
  hidden: [
    { name: 'One side each', in: { first: [8], second: [9] }, breaks: 'Starting to compare with the second side, or asking for at least two. Here one single case decides.' },
    { name: 'One very high side', in: { first: [1, 60, 1, 1], second: [2, 2] }, breaks: 'Comparing averages or sums. The 60 makes the average high, but it comes up in only one of four throws.', catches: ['Compares the sides place by place'] },
    { name: 'The same number on many sides', in: { first: [4, 4, 4], second: [4, 1, 4] }, breaks: 'Putting the sides into a set. Three sides with a 4 are three cases each time, not one.', catches: ['Counts equal sides only once'] },
    { name: 'Many draws', in: { first: [5, 0, 5], second: [0, 5] }, breaks: 'Taking everything that is no win of the first die as a win of the second. Half of the cases are draws.', catches: ['Gives the draws to the second die', 'Gives the draws to both'] },
    { name: 'Numbers below zero', in: { first: [-3, 0, -1], second: [-2, -2] }, breaks: 'Starting with 0 as the highest number so far, or taking a 0 for an empty side.' },
    { name: 'The second die has more sides', in: { first: [3], second: [1, 2, 4, 5, 6] }, breaks: 'Using the number of sides of the first die for both loops. The sides behind it are then never seen.', catches: ['Takes both dice for equally large'] },
    { name: 'Sides in any order', in: { first: [9, 2, 6, 2], second: [5, 8, 1] }, breaks: 'Walking through both dice side by side without sorting them first.', catches: ['Walks along without sorting'] },
    { name: 'The highest and the lowest number', in: { first: [1000000, -1000000], second: [-1000000, 1000000] }, breaks: 'A made-up border such as 999,999 for “higher than all sides”. Each die wins one case, and two are draws.' },
    { name: 'Largest dice, one wins every case', size: 1000, make: (r, n) => ({ first: sidesOf(r, n, 1, 1000000), second: sidesOf(r, n, -1000000, 0) }), want: ({ first, second }) => [first.length * second.length, 0], breaks: 'A counter that is too small. All 1,000,000 cases go to the first die.', catches: ['Compares the sides place by place'] },
    { name: 'Largest dice, few different numbers', size: 1000, make: (r, n) => ({ first: sidesOf(r, n, 0, 3), second: sidesOf(r, n, 0, 3) }), breaks: 'Anything wrong with equal numbers. About a quarter of all cases are draws here.', catches: ['Gives the draws to the second die', 'Counts equal sides only once'] },
    { name: 'Different sizes', size: 1000, make: (r, n) => ({ first: sidesOf(r, Math.max(1, n >> 2), -1000, 1000), second: sidesOf(r, n, -1000, 1000) }), breaks: 'Mixing up the two lengths, which is hard to see with dice of the same size.', catches: ['Takes both dice for equally large'] },
    { name: 'Largest dice by chance', size: 1000, make: 'random', breaks: 'Small slips at the ends of the sorted dice. With a million cases they show in the last digits.' },
  ],
  random: (r, n) => (n ? { first: sidesOf(r, n, -1000000, 1000000), second: sidesOf(r, n, -1000000, 1000000) } : { first: sidesOf(r, r.int(1, 6), 0, 9), second: sidesOf(r, r.int(1, 6), 0, 9) }),
  worst: (n) => ({ first: upTo(n).map((i) => n - i), second: upTo(n).map((i) => n - i) }),
  approaches: [{ code: { js: `
function casesWon(first, second) {
  const f = [...first].sort((x, y) => x - y);        //@ sort
  const s = [...second].sort((x, y) => x - y);       //@ sort
  let lower = 0, level = 0, one = 0, two = 0;
  for (const a of f) {
    while (lower < s.length && s[lower] < a) lower++;    //@ lower
    while (level < s.length && s[level] <= a) level++;   //@ level
    one += lower;                                    //@ count
    two += s.length - level;                         //@ count
  }
  return [one, two];                                 //@ end
}
` } }],
}
