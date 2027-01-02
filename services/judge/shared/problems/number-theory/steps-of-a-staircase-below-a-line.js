// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOST = 1000000000000
export default {
  level: 'very hard',
  sections: ['numbers', 'geometry'],
  call: {
    name: 'blocksBelow',
    takes: {
      n: { type: 'long', label: 'Pillars n', min: 1, max: MOST, most: 8 },
      m: { type: 'long', label: 'Divided by m', min: 1, max: MOST, most: 9 },
      a: { type: 'long', label: 'Rise a', min: -MOST, max: MOST, most: 9 },
      b: { type: 'long', label: 'Start b', min: -MOST, max: MOST, most: 9 },
    },
    gives: 'string',
  },
  examples: [
    { in: { n: 6, m: 4, a: 7, b: 2 }, out: '27', why: 'The beam is at 0.5, 2.25, 4, 5.75, 7.5 and 9.25 metres. Below it fit 0, 2, 4, 5, 7 and 9 blocks.' },
    { in: { n: 5, m: 3, a: -2, b: 4 }, out: '-2', why: 'The beam falls. One block stands at the place 0. At the last two places it is 2/3 and 4/3 of a metre below the ground, so 1 and 2 blocks are dug out.' },
    { in: { n: 4, m: 3, a: 6, b: -9 }, out: '0', why: 'The pillars have -3, -1, 1 and 3 blocks. What is dug out is just enough for the others.' },
  ],
  hidden: [
    { name: 'One pillar, on the ground', in: { n: 1, m: 5, a: -3, b: 0 }, breaks: 'Returning an empty text or "-0" for no blocks at all. The beam falls, but there is no second pillar.' },
    { name: 'Whole metres only', in: { n: 4, m: 1, a: 2, b: -5 }, breaks: 'Turning the picture although nothing is left. By 1 every remainder is 0, and the heights are -5, -3, -1 and 1.' },
    { name: 'All of it below the ground', in: { n: 4, m: 3, a: -1, b: -1 }, breaks: 'Rounding towards 0. At -1/3 of a metre one block has to go, not none.', catches: ['Rounds towards the ground'] },
    { name: 'From above to below', in: { n: 7, m: 5, a: -4, b: 9 }, breaks: 'Remainders below 0. In most languages -4 by 5 leaves -4, and the beam would fall again after the cut.', catches: ['Rounds towards the ground'] },
    { name: 'Touching everywhere', in: { n: 5, m: 2, a: 4, b: 6 }, breaks: 'Leaving out the block that just touches the beam. Here that happens at every pillar.', catches: ['Leaves out blocks that touch the beam'] },
    { name: 'A flat beam in the ground', in: { n: 4, m: 3, a: 0, b: -7 }, breaks: 'Dividing by a rise of 0 after the picture was turned, or digging two blocks at each place, not three.', catches: ['Rounds towards the ground'] },
    { name: 'The last pillar is not the end', in: { n: 3, m: 10, a: 7, b: 6 }, breaks: 'Counting the rows at the last pillar. The turned picture needs the height one place further on.', catches: ['Takes the height at the last pillar'] },
    { name: 'Rounded only once', in: { n: 8, m: 9, a: 5, b: 3 }, breaks: 'Adding up the exact heights and rounding the sum. Each pillar loses a part of its own.', catches: ['Rounds the whole sum once'] },
    { name: 'As many blocks as possible', size: MOST, make: (r, n) => ({ n, m: 1, a: MOST, b: MOST }), want: ({ n }) => String(BigInt(n) * BigInt(n - 1) / 2n * BigInt(MOST) + BigInt(n) * BigInt(MOST)), breaks: 'An answer in 64 bits. This one has 36 digits.', catches: ['pillar-by-pillar', 'Counts in plain numbers'] },
    { name: 'The deepest pit', size: MOST, make: (r, n) => ({ n, m: 1, a: -MOST, b: -MOST }), want: ({ n }) => String(-(BigInt(n) * BigInt(n - 1) / 2n * BigInt(MOST) + BigInt(n) * BigInt(MOST))), breaks: 'Writing a large negative number as text, digit by digit.', catches: ['pillar-by-pillar', 'Counts in plain numbers'] },
    { name: 'A trillion pillars, few rests', size: MOST, make: (r, n) => ({ n, m: 200003, a: r.int(-MOST, MOST), b: r.int(-MOST, MOST) }), breaks: 'Going from pillar to pillar. After 200,003 places the rests repeat, but the heights do not.', catches: ['pillar-by-pillar', 'Counts in plain numbers'] },
    { name: 'Turned as often as possible', size: MOST, make: (r, n) => ({ n, m: 956722026041, a: 591286729879, b: 365435296162 }), breaks: 'A loop over the rests. These numbers of Fibonacci need more turns than any others of this size.', catches: ['pillar-by-pillar', 'whole-rounds', 'Keeps the old start after turning'] },
    { name: 'Just below one block for each place', size: MOST, make: (r, n) => ({ n, m: MOST, a: MOST - 1, b: MOST - 1 }), breaks: 'The product a · n in 64 bits. It has 24 digits here.', catches: ['pillar-by-pillar', 'whole-rounds', 'Counts in plain numbers'] },
    { name: 'A long falling beam', size: MOST, make: (r, n) => ({ n, m: r.int(MOST / 2, MOST), a: -r.int(1, MOST), b: r.int(0, MOST) }), breaks: 'Everything at once: large numbers, a fall, and rests that do not repeat in time.', catches: ['pillar-by-pillar', 'whole-rounds', 'Rounds towards the ground'] },
  ],
  random: (r, size) => (size ? { n: size, m: r.int(MOST / 2, MOST), a: r.int(-MOST, MOST), b: r.int(-MOST, MOST) } : { n: r.int(1, 7), m: r.int(1, 7), a: r.int(-6, 9), b: r.int(-9, 9) }),
  worst: (n) => ({ n, m: 956722026041, a: 591286729879, b: 365435296162 }),
  approaches: [{ code: { js: `
function blocksBelow(pillars, parts, rise, start) {
  let n = BigInt(pillars), m = BigInt(parts), a = BigInt(rise), b = BigInt(start);   //@ begin
  let total = 0n;                            //@ begin
  while (true) {
    const restA = (a % m + m) % m, restB = (b % m + m) % m;   //@ rest
    total += (a - restA) / m * (n * (n - 1n) / 2n);   //@ slope
    total += (b - restB) / m * n;            //@ base
    const top = restA * n + restB;           //@ top
    if (top < m) return String(total);       //@ end
    [n, m, a, b] = [top / m, restA, m, top % m];   //@ turn
  }
}
` } }],
}
