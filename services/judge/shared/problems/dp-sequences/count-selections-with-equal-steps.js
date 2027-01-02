// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['hashing'],
  call: {
    name: 'countWays',
    takes: { row: { type: 'int[]', label: 'Numbers on the page', min: -2147483648, max: 2147483647, least: 1, upTo: 1000, most: 6 } },
    gives: 'int',
  },
  examples: [
    { in: { row: [9, 6, 3, 0, 3, 3] }, out: 6, why: '9, 6, 3 works with each of the three 3s. Then there are 9, 6, 3, 0 and 6, 3, 0 with the step −3, and 3, 3, 3 with the step 0.' },
    { in: { row: [4, 4, 7, 4, 4, 10] }, out: 7, why: 'Three of the four 4s can be chosen in 4 ways, and all four in 1. With the step 3 there is 4, 7, 10, once with each 4 in front of the 7.' },
    { in: { row: [5, 1, 4, 8, 2] }, out: 0, why: 'No three numbers keep the same step. Two numbers always do, but two are not enough.' },
  ],
  hidden: [
    { name: 'One number', in: { row: [12] }, breaks: 'Reading a second number that is not there. With one or two numbers the answer is 0.' },
    { name: 'Only a pair', in: { row: [-5, 20] }, breaks: 'Counting pairs. Two numbers always have a single step, and still they are not enough.', catches: ['Counts the pairs too'] },
    { name: 'Two numbers in between', in: { row: [1, 50, 8, -3, 15] }, breaks: 'Looking only at stretches without a gap. 1, 8, 15 is good, and other numbers stand between them.', catches: ['Looks only at neighbours in the row'] },
    { name: 'The same numbers at other places', in: { row: [6, 6, 2, 2, -2] }, breaks: 'Counting each row of numbers once. 6, 2, −2 can be circled in four ways.', catches: ['Counts equal numbers once', 'Keeps only the last entry for a step'] },
    { name: 'Only upwards and only downwards', in: { row: [30, 10, 20, 20, 30, 10] }, breaks: 'Forgetting falling rows, or thinking that equal numbers make no step.', catches: ['Looks only upwards'] },
    { name: 'A step beyond 32 bits', in: { row: [-2000000000, 2000000000, 1705032704] }, breaks: 'A step in 32 bits. The first step is 4 billion, which turns into −294,967,296 there, and that is exactly the second step.', catches: ['Measures steps in 32 bits'] },
    { name: 'The two ends of the range', in: { row: [-2147483648, 2147483647, 2147483646] }, breaks: 'The widest step there is, 4,294,967,295. In 32 bits it turns into −1, and the next step really is −1.', catches: ['Measures steps in 32 bits'] },
    { name: 'Many steps beyond 32 bits', make: () => ({ row: [...Array(4).fill(-2100000000), ...Array(4).fill(2100000000), ...Array(4).fill(2005032704)] }), want: () => 15, breaks: 'The same slip at many pairs at once. Only the four equal numbers in each group are good, and each group has 5 ways.', catches: ['Measures steps in 32 bits'] },
    { name: 'Sixty equal numbers', make: () => ({ row: Array(60).fill(-7) }), want: () => 536394673, breaks: 'Following every way. There are more than a million times a million of them, and the plain number does not fit into a JavaScript number without loss.', catches: ['follow-each-way', 'Takes the remainder only at the end'] },
    { name: 'Largest size, all equal', size: 1000, make: (r, n) => ({ row: Array(n).fill(2147483647) }), want: ({ row }) => { const n = BigInt(row.length); return Number(((1n << n) - 1n - n - (n * (n - 1n)) / 2n) % 1000000007n) }, breaks: 'Any selection of three or more is good here, so the count has 300 digits. The remainder has to be taken all the way.', catches: ['follow-each-way', 'look-back-from-each-pair: python', 'Takes the remainder only at the end'] },
    { name: 'Largest size, a new step for each pair', size: 1000, make: 'worst', breaks: 'Looking at a third number for each pair. Half a million different steps also show whether your map is quick.', catches: ['follow-each-way: python'], near: ['look-back-from-each-pair: python'] },
    { name: 'Largest size, a few values', size: 1000, make: (r, n) => ({ row: r.ints(n, -6, 6) }), breaks: 'Keeping just one entry for a step. Here the same step leads to a place from a hundred others.', catches: ['follow-each-way', 'Keeps only the last entry for a step', 'Takes the remainder only at the end'], near: ['look-back-from-each-pair: python'] },
    { name: 'Largest size, by chance', size: 1000, make: 'random', breaks: 'Mixing up where a row ends and which step it has. Steps of all sizes occur, up and down.', catches: ['follow-each-way: python', 'Looks only upwards', 'Looks only at neighbours in the row'], near: ['look-back-from-each-pair: python'] },
  ],
  random: (r, n = null) => (n ? { row: r.chance(0.5) ? r.ints(n, -400, 400) : Array.from({ length: n }, (_, i) => 3 * i + r.int(-300, 300)) } : { row: r.ints(r.int(3, 6), 0, r.pick([2, 4, 6])) }),
  worst: (n) => ({ row: range(0, n).map((i) => i * i * 7 + i) }),
  approaches: [{ code: { js: `
function countWays(row) {
  const MOD = 1000000007;
  let total = 0;
  const maps = row.map(() => new Map());               //@ begin
  for (let j = 0; j < row.length; j++) {
    for (let i = 0; i < j; i++) {
      const step = row[j] - row[i];
      const older = maps[i].get(step) ?? 0;            //@ ask
      total = (total + older) % MOD;                   //@ ask
      maps[j].set(step, ((maps[j].get(step) ?? 0) + older + 1) % MOD);  //@ write
    }
  }
  return total;                                        //@ end
}
` } }],
}
