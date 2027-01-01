// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['arrays'],
  call: {
    name: 'pairsInSight',
    takes: { heights: { type: 'int[]', label: 'Heights of the towers', min: 1, max: 1000000000, least: 1, upTo: 200000, most: 8 } },
    gives: 'long',
  },
  examples: [
    { in: { heights: [6, 3, 3, 5, 2, 5] }, out: 10, why: 'Six towers make 15 pairs. The first 5 cuts off five of them: it hides the 2 from all three before it, and the last 5 from both towers of height 3.' },
    { in: { heights: [4, 4, 4] }, out: 3, why: 'The tower in the middle is not taller than the others, so the two at the ends see each other as well.' },
    { in: { heights: [2, 7, 3] }, out: 2, why: 'Only neighbours. The 7 stands between the other two and is taller than both.' },
  ],
  hidden: [
    { name: 'A single tower', in: { heights: [5] }, breaks: 'Counting a tower as a pair with itself. A tower alone has no other one to see, so the answer is 0.' },
    { name: 'All of the same height', in: { heights: [7, 7, 7, 7] }, breaks: 'Taking the same height for a wall. Here each tower sees all the others, 6 pairs in all.', catches: ['Lets the same height hide a tower', 'Forgets the towers of the same height'] },
    { name: 'Two small ones between two tall ones', in: { heights: [9, 4, 4, 9] }, breaks: 'Throwing out a tower when the next one of the same height comes. The last 9 sees both small ones and the first 9.', catches: ['Forgets the towers of the same height'] },
    { name: 'Three tall ones in front', in: { heights: [8, 8, 8, 3, 1] }, breaks: 'Counting a whole group of tall ones for each tower that comes later. Only the last 8 is in sight of the 3, the two before it are hidden.', catches: ['Counts the whole group of taller ones'] },
    { name: 'The 5 in the middle', in: { heights: [3, 5, 3] }, breaks: 'Remembering how often a height came so far. The two 3 do not see each other, because a 5 came in between.', catches: ['Counts towers of the same height across a taller one'] },
    { name: 'Two hills', in: { heights: [1, 4, 2, 3, 2, 4, 1] }, breaks: 'Looking only for the next taller one. The two 4 see each other over the whole valley.', catches: ['Only looks for the next taller one', 'Counts the whole group of taller ones'] },
    { name: 'Lowest and largest heights', in: { heights: [1000000000, 1, 1000000000, 1, 999999999] }, breaks: 'A start value of a billion that means “no tower”. Here a tower really is that tall.' },
    { name: 'Largest size, all the same height', size: 200000, make: 'worst', want: ({ heights }) => heights.length * (heights.length - 1) / 2, breaks: 'Counting the pairs one by one, or in 32 bits. There are 19,999,900,000 of them.', catches: ['walk-from-each', 'everybody-on-the-stack', 'Counts in 32 bits'] },
    { name: 'Largest size, falling all the way', size: 200000, make: (r, n) => ({ heights: range(0, n).map((i) => 1000000000 - 5000 * i) }), want: ({ heights }) => heights.length - 1, breaks: 'Looking back through all towers that are taller. None is ever taken off the stack here, and only the neighbour is in sight.', catches: ['walk-from-each', 'Only looks for the next taller one'] },
    { name: 'Largest size, a flat valley', size: 200000, make: (r, n) => ({ heights: [...Array(n >> 2).fill(900), ...Array(2 * (n >> 2)).fill(400), ...Array(n >> 2).fill(900)] }), want: ({ heights }) => (heights.length / 2) * (heights.length / 2 + 1), breaks: 'Counting in 32 bits again, and losing the tall ones on the left. They see those on the right over 100,000 smaller towers.', catches: ['walk-from-each', 'everybody-on-the-stack', 'Counts in 32 bits', 'Forgets the towers of the same height'] },
    { name: 'Largest size, high and low in turn', size: 200000, make: (r, n) => ({ heights: range(0, n).map((i) => (i % 2 ? r.int(1, 1000) : 900000 + (i >> 1) % 80)) }), breaks: 'Every mistake with equal heights that come back after a taller one. The tall ones rise in 80 steps and begin again, over a thousand times.', catches: ['walk-from-each: python', 'Counts towers of the same height across a taller one', 'Counts the whole group of taller ones'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Anything that holds only for a neat order. Large and small groups of the same height come in every mixture.', catches: ['Only looks for the next taller one', 'Lets the same height hide a tower'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ heights: r.ints(n, 1, n > 8 ? 30000 : r.pick([2, 4, 9])) }),
  worst: (n) => ({ heights: Array(n).fill(7) }),
  approaches: [{ code: { js: `
function pairsInSight(heights) {
  const groups = [];
  let pairs = 0;                                  //@ begin
  for (const h of heights) {
    while (groups.length && groups.at(-1)[0] < h) {   //@ smaller
      pairs += groups.pop()[1];                   //@ smaller
    }
    let same = 0;
    if (groups.length && groups.at(-1)[0] === h) {
      same = groups.pop()[1];                     //@ same
      pairs += same;                              //@ same
    }
    if (groups.length) {
      pairs++;                                    //@ taller
    }
    groups.push([h, same + 1]);                   //@ join
  }
  return pairs;                                   //@ end
}
` } }],
}
