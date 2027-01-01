// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'hard',
  sections: ['dp-sequences'],
  call: {
    name: 'longestStairs',
    takes: {
      first: { type: 'int[]', label: 'Heights in the first row', min: 1, max: 1000000, least: 1, upTo: 3000, most: 7 },
      second: { type: 'int[]', label: 'Heights in the second row', min: 1, max: 1000000, least: 1, upTo: 3000, most: 7 },
    },
    gives: 'int',
  },
  examples: [
    { in: { first: [3, 5, 8, 6, 7, 6, 2], second: [3, 6, 6, 7, 8, 5] }, out: 3, why: 'The blocks 3, 6 and 7 can stay in both rows. 3, 6, 7, 8 would be longer, but in the first row the 8 comes too early.' },
    { in: { first: [4, 2], second: [7, 5, 9] }, out: 0, why: 'No height is in both rows, so all blocks have to go.' },
    { in: { first: [5, 5, 5], second: [5, 5] }, out: 1, why: 'Two blocks of the same height are no stairs. One of them can stay.' },
  ],
  hidden: [
    { name: 'One block each', in: { first: [7], second: [7] }, breaks: 'Counting only steps up from one block to the next. A single block that both rows have is an answer of 1.' },
    { name: 'The wrong common row', in: { first: [3, 6, 4], second: [6, 3, 4] }, breaks: 'Finding a longest common row first and looking for stairs in it afterwards. 6, 4 is as long as 3, 4, but it goes down.', catches: ['First the common row, then the rising one'] },
    { name: 'One against three', in: { first: [5], second: [5, 5, 5] }, breaks: 'Comparing the best with the number that was just written. The next 5 then stands on the one before it, although the first row has only one.', catches: ['Uses a block more than once'] },
    { name: 'Twins', in: { first: [2, 2], second: [2, 2] }, breaks: 'Comparing with “not higher” instead of “lower”. Two blocks of height 2 are no step.', catches: ['Lets equal heights count as a step'] },
    { name: 'The other way round', in: { first: [1, 2, 3], second: [3, 2, 1] }, breaks: 'Asking only whether a height exists in the second row. All three do, but in the opposite order.', catches: ['Forgets the order of the second row'] },
    { name: 'The lowest comes last', in: { first: [3, 6, 2], second: [2, 3, 6] }, breaks: 'Beginning with the lowest block that both rows have. Behind the 2 nothing is left of the first row.', catches: ['Always steps to the lowest next block'] },
    { name: 'The end is not the best', in: { first: [2, 4, 1], second: [2, 4, 1] }, breaks: 'Returning the number of the last block. The stairs 2, 4 end one place earlier.', catches: ['Returns the number of the last block'] },
    { name: 'Largest size, all alike', size: 3000, make: (r, n) => ({ first: Array(n).fill(1000000), second: Array(n).fill(1000000) }), want: () => 1, breaks: 'Looking back from every pair. Here all 9 million pairs have equal heights, and each would look at up to 3,000 places.', catches: ['every-choice', 'look-back', 'Lets equal heights count as a step', 'Uses a block more than once'] },
    { name: 'Largest size, two equal stairs', size: 3000, make: (r, n) => { const stairs = upTo(n).map((i) => 1 + 333 * i + r.int(0, 300)); return { first: stairs, second: stairs.slice() } }, want: ({ first }) => first.length, breaks: 'Skipping left and right again and again. Nothing has to be skipped here, but the recursion tries it all the same.', catches: ['every-choice'] },
    { name: 'Largest size, by chance', size: 3000, make: 'random', breaks: 'Two tables one after the other. What is lost in the first one, the second one cannot bring back.', catches: ['every-choice', 'First the common row, then the rising one'] },
  ],
  random: (r, n) => ({ first: r.list(n || r.int(1, 7), () => r.int(1, n || 8)), second: r.list(n || r.int(1, 7), () => r.int(1, n || 8)) }),
  approaches: [{ code: { js: `
function longestStairs(first, second) {
  const stairs = new Array(second.length).fill(0);           //@ begin
  for (const x of first) {
    let best = 0;                                            //@ next
    for (let j = 0; j < second.length; j++) {
      if (second[j] < x) {
        best = Math.max(best, stairs[j]);                    //@ lower
      } else if (second[j] === x) {
        stairs[j] = Math.max(stairs[j], best + 1);           //@ same
      }
    }
  }
  return Math.max(...stairs);                                //@ end
}
` } }],
}
