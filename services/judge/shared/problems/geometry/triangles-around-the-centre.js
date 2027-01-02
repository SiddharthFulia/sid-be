// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (p) => `(${p[0]}, ${p[1]})`.replaceAll('-', '−')
const some = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`
export default {
  level: 'hard',
  sections: ['two-pointers', 'sorting'],
  call: {
    name: 'litFromAllSides',
    takes: { lamps: { type: 'int[][]', label: 'Places of the lamps', min: -1000000, max: 1000000, least: 3, upTo: 200000, wide: 2, most: 7 } },
    gives: 'long',
    valid({ lamps }) {
      if (lamps.some((p) => p.length !== 2)) return 'Every lamp needs exactly two numbers, x and y.'
      if (lamps.some((p) => p[0] === 0 && p[1] === 0)) return 'No lamp may stand at (0, 0), that is the place of the statue.'
    },
  },
  examples: [
    { in: { lamps: [[4, 1], [-1, 3], [-4, -1], [1, -2], [-3, -3]] }, out: 3, why: 'Of the 10 groups, 3 have the statue strictly inside. In 3 others it lies on the side between (4, 1) and (−4, −1), and 4 miss it.' },
    { in: { lamps: [[3, 1], [-2, 2], [-4, 4], [-1, -3]] }, out: 2, why: 'Two lamps stand in the same direction. Each of them makes a triangle with (3, 1) and (−1, −3).' },
    { in: { lamps: [[2, 5], [4, 1], [-3, 2], [1, 3], [-5, 1]] }, out: 0, why: 'All lamps stand on the upper side. Below, the statue is always dark.' },
  ],
  hidden: [
    { name: 'Three lamps across the seam', in: { lamps: [[-3, 2], [-4, -1], [-1, -5]] }, breaks: 'A half turn that ends at the seam, where the angles jump from 180 to −180 degrees. All three lamps stand on the left, but on both sides of it.', catches: ['Does not go over the seam'] },
    { name: 'Two lamps opposite', in: { lamps: [[2, 1], [-6, -3], [1, -4]] }, breaks: 'Counting a statue that stands exactly on a side. The way from (2, 1) to (−6, −3) runs right through it.', catches: ['Counts a statue on a side as well'] },
    { name: 'Only two opposite directions', in: { lamps: [[1, 2], [3, 6], [-2, -4], [-1, -2]] }, breaks: 'Taking groups out twice. Every group holds two opposite lamps here, and each one may be taken out once only.', catches: ['Takes out opposite lamps from both ends'] },
    { name: 'Lamps on all four sides', in: { lamps: [[7, 0], [0, 7], [-7, 0], [0, -7]] }, breaks: 'Seeing lamps to the left, right, above and below and calling it lit. Any three of these four have the statue on a side.', catches: ['Counts a statue on a side as well'] },
    { name: 'Six lamps at three places', in: { lamps: [[4, 0], [-3, 5], [-3, -5], [4, 0], [-3, 5], [-3, -5]] }, breaks: 'Putting lamps of one direction into a set. Every lamp counts on its own, so 2 · 2 · 2 groups work.', catches: ['Counts each direction only once'] },
    { name: 'Four in one direction', in: { lamps: [[1, 1], [2, 2], [3, 3], [4, 4], [-5, 1], [1, -5]] }, breaks: 'Calling lamps of the same direction ahead of each other both ways. Then groups with two of them are taken out twice.', catches: ['Counts lamps of one direction as ahead of each other', 'Counts each direction only once'] },
    { name: 'A hair’s breadth inside', in: { lamps: [[1000000, 999999], [-999999, -999998], [1, -1], [-1, 1]] }, breaks: 'Comparing angles as rounded decimals. The first two lamps look opposite, but the statue is a tiny bit off their line, on the side of (1, −1).', catches: ['Compares angles with a tolerance'] },
    { name: 'And once more, in the far corner', in: { lamps: [[-1000000, 999999], [999999, -999998], [5, 5], [-5, -5], [999998, -999997]] }, breaks: 'A tolerance for angles again. Two lamps are less than a billionth of a degree apart, and a third one misses their opposite by as little.', catches: ['Compares angles with a tolerance'] },
    { name: 'Two hundred lamps', size: 200, make: (r, n) => ({ lamps: r.list(n, () => [r.int(-4, 4), r.pick([-4, -2, -1, 1, 2, 4])]) }), breaks: 'A rule for equal or opposite directions that only fits single lamps. Here many lamps share each direction.', catches: ['Counts a statue on a side as well', 'Takes out opposite lamps from both ends', 'Counts lamps of one direction as ahead of each other'] },
    { name: 'Nine thousand lamps', size: 9000, make: 'random', breaks: 'Three loops: 121 billion groups. And a result in 32 bits, because about 30 billion of them work.', catches: ['every-three', 'ask-all-others: python', 'Keeps the result in 32 bits'], near: ['ask-all-others: js, cpp'] },
    { name: 'Largest size, three directions', size: 200000, make: (r, n) => ({ lamps: r.shuffle(range(0, n).map((i) => { const k = 1 + (i % 9000); return [[5 * k, k], [-3 * k, 4 * k], [-2 * k, -7 * k]][i % 3] })) }), want: ({ lamps }) => range(0, 3).reduce((all, k) => all * Math.floor((lamps.length + 2 - k) / 3), 1), breaks: 'A result in 32 bits. One lamp of each direction gives 296 trillion groups.', catches: ['every-three', 'ask-all-others', 'Keeps the result in 32 bits', 'Counts each direction only once'] },
    { name: 'Largest size, upper half only', size: 200000, make: (r, n) => ({ lamps: r.list(n, () => [r.int(-1000000, 1000000), r.int(0, 1000000) || 1]) }), want: () => 0, breaks: 'Walking on from each lamp to the end of its half turn. That end is thousands of lamps away, 10 billion steps in all.', catches: ['every-three', 'ask-all-others'] },
    { name: 'Largest size, a cross', size: 200000, make: (r, n) => ({ lamps: r.shuffle(range(0, n).map((i) => { const k = 1 + (i >> 2); return [[k, 0], [0, k], [-k, 0], [0, -k]][i & 3] })) }), want: () => 0, breaks: 'Anything that counts sides. Each group has two lamps opposite or two in one direction, so not a single one is right.', catches: ['every-three', 'ask-all-others', 'Counts a statue on a side as well', 'Takes out opposite lamps from both ends'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Trying groups or pairs. About a quarter of all groups work, 333 trillion, so they can only be counted many at a time.', catches: ['every-three', 'ask-all-others', 'Keeps the result in 32 bits'] },
  ],
  random(r, n) {
    const top = n ? 1000000 : 4, one = () => { for (;;) { const p = [r.int(-top, top), r.int(-top, top)]; if (p[0] || p[1]) return p } }
    if (n) return { lamps: r.list(n, one) }
    const first = r.list(r.int(3, 7), one)
    return { lamps: first.map((p) => { if (r.chance(0.7)) return p; const q = r.pick(first), k = r.pick([-1, -1, 1, 2]), moved = [q[0] * k, q[1] * k]; return moved.every((v) => Math.abs(v) <= 9) ? moved : p }) }
  },
  worst: (n) => ({ lamps: range(0, n).map((i) => { const w = (2 * Math.PI * ((i * 7919 + 1) % n)) / n; return [Math.round(999999 * Math.cos(w)), Math.round(999999 * Math.sin(w))] }) }),
  approaches: [{ code: { js: `
function three(x) {
  return x * (x - 1) * (x - 2) / 6;
}

function litFromAllSides(lamps) {
  const n = lamps.length, ways = [], count = [];
  const order = lamps.map(([x, y]) => [Math.atan2(y, x), x, y]);
  order.sort((p, q) => p[0] - q[0]);                               //@ sort
  for (const [, x, y] of order) {
    const [u, v] = ways.length > 0 ? ways[ways.length - 1] : [0, 0];
    if (u * y - v * x === 0 && u * x + v * y > 0) {
      count[count.length - 1]++;
    } else {
      ways.push([x, y]);
      count.push(1);
    }
  }
  const m = ways.length;
  let end = 0, ahead = 0, missed = 0, twice = 0;
  for (let k = 0; k < m; k++) {
    if (end > k) ahead -= count[k];                                //@ leave
    else end = k + 1;                                              //@ start
    const [x, y] = ways[k];
    let opposite = 0;
    while (end < k + m) {                                          //@ roll
      const [u, v] = ways[end % m], side = x * v - y * u;
      if (side === 0) opposite = count[end % m];
      if (side <= 0) break;
      ahead += count[end % m];
      end++;
    }
    missed += three(ahead + count[k]) - three(ahead);              //@ first
    twice += count[k] * opposite * (n - 1 - opposite);             //@ edge
  }
  return three(n) - missed - twice / 2;                            //@ rest
}
` } }],
}
