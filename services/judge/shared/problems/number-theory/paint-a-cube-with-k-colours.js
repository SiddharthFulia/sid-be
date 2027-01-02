// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const P = 1000003
const KINDS = [[1, 6, 8], [6, 3, 2], [3, 4, 4], [8, 2, 4], [6, 3, 4]]
const alone = ([, a, b], k, c) => BigInt(k) ** BigInt(a) * BigInt(c) ** BigInt(b)
const answerOf = ({ colours, beads }) => Number(KINDS.reduce((sum, kind) => sum + BigInt(kind[0]) * alone(kind, colours, beads), 0n) / 24n % BigInt(P))
export default {
  level: 'hard',
  sections: ['geometry', 'dp-advanced'],
  call: {
    name: 'differentCubes',
    takes: {
      colours: { type: 'int', label: 'Colours for the sides', min: 1, max: 1000000000, most: 9 },
      beads: { type: 'int', label: 'Kinds of beads', min: 1, max: 1000000000, most: 9 },
    },
    gives: 'int',
  },
  examples: [
    { in: { colours: 2, beads: 2 }, out: 776, why: 'There are 2¹⁴ = 16,384 ways to fill the 14 places. Most cubes can be turned so that they look different in 24 ways, but not all of them.' },
    { in: { colours: 1, beads: 3 }, out: 333, why: 'Only the beads differ here. 6,561 ways to place them, and 333 cubes.' },
    { in: { colours: 5, beads: 1 }, out: 800, why: 'All beads are alike, so only the sides count: 15,625 ways to paint them, and 800 cubes.' },
  ],
  hidden: [
    { name: 'Nothing to choose', in: { colours: 1, beads: 1 }, breaks: 'Dividing all paintings by 24 and rounding down. There is a single painting, and a 24th of it would be no cube at all.' },
    { name: 'Only the beads differ', in: { colours: 1, beads: 2 }, breaks: 'Calling a cube and its mirror image the same. With four beads of each kind there are two that no turn brings together.', catches: ['Takes mirror images for the same'] },
    { name: 'Only the sides differ', in: { colours: 4, beads: 1 }, breaks: 'Leaving out the turns around the edges, or counting each corner axis once. Then the sum is divided by too few turns.', catches: ['Takes mirror images for the same', 'Forgets the axes through the edges', 'Turns each corner axis only once'] },
    { name: 'Sides and beads together', in: { colours: 3, beads: 2 }, breaks: 'Counting sides and beads apart and multiplying. 57 · 23 is 1,311, but the two can be put together in many ways.', catches: ['Multiplies the two counts', 'Forgets to do nothing'] },
    { name: 'A sum beyond the prime', size: 12, make: (r, n) => ({ colours: n, beads: 5 }), want: () => 784997, breaks: 'Taking the remainder by 1,000,003 and dividing by 24 after that. What is left need not be a multiple of 24.', catches: ['paint-and-turn', 'Divides what is left by 24'] },
    { name: 'Powers with 28 digits', size: 100, make: (r, n) => ({ colours: n, beads: Math.max(1, n - 10) }), want: answerOf, breaks: 'Working out the powers as plain numbers. From 16 digits on JavaScript rounds them, and 64 bits run over.', catches: ['paint-and-turn'] },
    { name: 'A billion colours, one bead', size: 1000000000, make: (r, n) => ({ colours: n, beads: 1 }), want: answerOf, breaks: 'Painting all cubes, and powers with 55 digits that are rounded.', catches: ['paint-and-turn', 'Divides all paintings by 24'] },
    { name: 'One colour, a billion beads', size: 1000000000, make: (r, n) => ({ colours: 1, beads: n }), want: answerOf, breaks: 'Painting all cubes. Seventy-two zeros stand behind the 1 in the number of ways.', catches: ['paint-and-turn', 'Takes mirror images for the same'] },
    { name: 'As much of everything as possible', size: 1000000000, make: (r, n) => ({ colours: n, beads: n }), want: answerOf, breaks: 'Any loop over the colours, and a product of two remainders that no longer fits.', catches: ['paint-and-turn'] },
    { name: 'Many of both, by chance', size: 1000000000, make: 'random', want: answerOf, breaks: 'Painting all cubes, and dividing what is left by 24.', catches: ['paint-and-turn', 'Divides what is left by 24'] },
  ],
  random: (r, n) => {
    if (n) return { colours: r.int(1, n), beads: r.int(1, n) }
    const [colours, beads] = r.pick([[1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [1, 2], [1, 3], [1, 4], [2, 2], [3, 2]])
    return { colours, beads }
  },
  worst: (n) => ({ colours: n, beads: n }),
  approaches: [{ code: { js: `
const P = 1000003, M = 24 * P;
// turns of this kind, loops of sides, loops of corners
const KINDS = [[1, 6, 8], [6, 3, 2], [3, 4, 4], [8, 2, 4], [6, 3, 4]];

function power(base, exponent) {
  let result = 1;
  for (let i = 0; i < exponent; i++) result = result * (base % M) % M;
  return result;
}

function differentCubes(colours, beads) {
  let total = 0;                                 //@ begin
  for (const [turns, sides, corners] of KINDS) {
    const alone = power(colours, sides) * power(beads, corners) % M;   //@ kind
    total += turns * alone;                      //@ kind
  }
  return total % M / 24;                         //@ end
}
` } }],
}
