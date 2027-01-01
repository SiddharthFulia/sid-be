// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['stacks-and-queues', 'arrays'],
  call: {
    name: 'countStaircases',
    takes: {
      towers: { type: 'int[]', label: 'Heights of the towers', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 10 },
      k: { type: 'long', label: 'Bricks in the box k', min: 0, max: 100000000000000 },
    },
    gives: 'long',
  },
  examples: [
    { in: { towers: [7, 5, 3, 8, 6, 7, 6], k: 4 }, out: 19, why: 'For 5, 3, 8, 6 the box is just enough: two bricks for the 3, two for the 6. For 7, 5, 3 it is not, because both have to reach the 7, and that takes 2 + 4 bricks.' },
    { in: { towers: [5, 1, 3], k: 5 }, out: 5, why: 'All stretches but the whole row. There the 1 needs four bricks, and the 3 needs two as well, since it stands behind a 5.' },
    { in: { towers: [3, 3, 2, 4], k: 0 }, out: 6, why: 'Without bricks only what never falls counts: the four single towers, 3, 3 and 2, 4.' },
  ],
  hidden: [
    { name: 'One tower', in: { towers: [5], k: 0 }, breaks: 'Needing at least two towers. A single one never falls and costs nothing.' },
    { name: 'The second one behind a high tower', in: { towers: [9, 1, 8], k: 8 }, breaks: 'Comparing each tower with its left neighbour as it stands now. The 8 has to reach the 9 too.', catches: ['Counts against the old height of the neighbour'] },
    { name: 'One tower lifts three steps', in: { towers: [7, 2, 4, 6], k: 6 }, breaks: 'Lifting only the first step behind the new tower. Here 2, 4 and 6 are all lower than the 7.', catches: ['Lifts only the nearest step'] },
    { name: 'Three of equal height', in: { towers: [2, 2, 2], k: 0 }, breaks: 'Asking for a real step up. Equal heights never lead down, so all six stretches count.', catches: ['Wants every step to rise'] },
    { name: 'The high one stays behind', in: { towers: [8, 1, 1, 1, 2], k: 7 }, breaks: 'Taking away the left tower and only its own bricks. Without the 8 the others need none at all.', catches: ['Drops the left tower, not its water line'] },
    { name: 'An empty place', in: { towers: [1, 0, 1, 0, 0], k: 2 }, breaks: 'Treating 0 as the end of the row. An empty place is a tower of height 0 and can get bricks.', catches: ['Counts against the old height of the neighbour'] },
    { name: 'More than 32 bits', in: { towers: [1000000000, 0, 0, 0, 0, 0], k: 3000000000 }, breaks: 'Counting bricks in 32 bits. Three towers need 3,000,000,000, and the fourth one is too much.', catches: ['Counts bricks in 32 bits'] },
    { name: 'A wide step', in: { towers: [1000000000, 5, 4, 3, 2, 1], k: 4999999984 }, breaks: 'Multiplying height and width in 32 bits. Five towers are lifted by 999,999,995 at once, and the box is one brick short.', catches: ['Counts bricks in 32 bits'] },
    { name: 'Bricks for everything', in: { towers: [4, 3, 2, 1], k: 100000000000000 }, breaks: 'A window that never has to be cut. All ten stretches count.' },
    { name: 'Largest size, a small box', size: 100000, make: (r, n) => ({ towers: r.ints(n, 0, 1000), k: 20000 }), breaks: 'Small slips that need many steps: the window is about 45 towers long and is cut at nearly every turn.', catches: ['Lifts only the nearest step', 'Counts against the old height of the neighbour', 'Drops the left tower, not its water line'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Walking on from every left end. About 40,000 towers fit into the window here.', catches: ['each-left-end', 'Counts bricks in 32 bits'] },
    { name: 'Largest size, down all the way', size: 100000, make: (r, n) => ({ towers: range(0, n).map((i) => n - i), k: 100000000000000 }), want: ({ towers: { length: n } }) => (n * (n + 1)) / 2, breaks: 'Counting in 32 bits: 5,000,050,000 stretches. And every new tower lifts all that stand behind it.', catches: ['each-left-end'] },
    { name: 'Largest size, no fall at all', size: 100000, make: (r, n) => ({ towers: range(0, n).map((i) => i >> 1), k: 0 }), want: ({ towers: { length: n } }) => (n * (n + 1)) / 2, breaks: 'Lifting step by step although nothing is to be lifted. All 100,000 towers lie in the queue as steps of their own here.', catches: ['each-left-end', 'Wants every step to rise'] },
  ],
  random: (r, n = r.int(1, 8)) => (n > 10 ? { towers: r.ints(n, 0, 1000000000), k: 20000000000000 } : { towers: r.ints(n, 0, r.pick([3, 6, 9])), k: r.int(0, 10) }),
  worst: (n) => ({ towers: Array.from({ length: n }, (_, i) => (n - i) * 1000 + ((i * 7919) % 5000)), k: 100000000000000 }),
  approaches: [{ code: { js: `
function countStaircases(towers, k) {
  // The left end of the window is the end of both lists, its right end is at \`back\`
  const heights = [], widths = [];                           //@ begin
  let back = 0, right = towers.length - 1, bricks = 0, count = 0;  //@ begin
  for (let left = right; left >= 0; left--) {
    const height = towers[left];                             //@ enter
    let width = 1;                                           //@ enter
    while (heights.length > back && heights[heights.length - 1] < height) {
      const wide = widths.pop();                             //@ lift
      bricks += (height - heights.pop()) * wide;             //@ lift
      width += wide;                                         //@ lift
    }
    heights.push(height);                                    //@ enter
    widths.push(width);                                      //@ enter
    while (bricks > k) {
      bricks -= heights[back] - towers[right];               //@ cut
      right--;                                               //@ cut
      widths[back]--;                                        //@ cut
      if (widths[back] === 0) back++;                        //@ cut
    }
    count += right - left + 1;                               //@ count
  }
  return count;                                              //@ end
}
` } }],
}
