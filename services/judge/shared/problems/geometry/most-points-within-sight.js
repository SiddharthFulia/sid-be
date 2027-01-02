// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (p) => `(${p[0]}, ${p[1]})`.replaceAll('-', '−')
const some = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`
const half = (x, y) => (y < 0 || (y === 0 && x < 0) ? 1 : 0)
function seen(p, q, [a, b]) {
  const x = p[0] * q[0] + p[1] * q[1], y = p[0] * q[1] - p[1] * q[0], sides = half(x, y) - half(a, b)
  return sides !== 0 ? sides < 0 : x * b - y * a >= 0
}
const waysOf = (mast, animals) => animals.map(([x, y]) => [x - mast[0], y - mast[1]])
const atMast = ([x, y]) => x === 0 && y === 0
const map = (mast, animals, { rays = [], tone = {} } = {}) => ({ points: [mast, ...animals], lines: rays.map(([i, look]) => [0, i + 1, look]), tone: { kept: [0], ...Object.fromEntries(Object.entries(tone).map(([look, list]) => [look, list.map((i) => i + 1)])) } })
function look(mast, animals, first, view, good = 'pair') {
  const ways = waysOf(mast, animals), here = range(0, ways.length).filter((i) => atMast(ways[i])), others = range(0, ways.length).filter((i) => i !== first && !atMast(ways[i]) && seen(ways[first], ways[i], view))
  return { all: [first, ...others, ...here], picture: map(mast, animals, { rays: [...others.map((i) => [i, good]), [first, good === 'good' ? 'good' : 'now']], tone: good === 'good' ? { good: [first, ...others, ...here] } : { now: [first], pair: [...others, ...here] } }) }
}
export default {
  level: 'hard',
  sections: ['sliding-window', 'sorting'],
  call: {
    name: 'mostInSight',
    takes: {
      mast: { type: 'int[]', label: 'Place of the mast', min: -500000, max: 500000, least: 2, upTo: 2, most: 2 },
      view: { type: 'int[]', label: 'Left edge of the view', min: -1000, max: 1000, least: 2, upTo: 2, most: 2 },
      animals: { type: 'int[][]', label: 'Places of the animals', min: -500000, max: 500000, least: 1, upTo: 100000, wide: 2, most: 7 },
    },
    gives: 'int',
    valid({ view, animals }) {
      if (view[0] === 0 && view[1] === 0) return 'The view needs a direction, so [0, 0] is not possible.'
      if (animals.some((p) => p.length !== 2)) return 'Every animal needs exactly two numbers, x and y.'
    },
  },
  examples: [
    { in: { mast: [5, 3], view: [2, 3], animals: [[7, 6], [2, 1], [8, 3], [1, 3], [6, 0], [2, 4]] }, out: 3, why: 'The view is about 56 degrees wide. Turned to the left it holds (2, 4), (1, 3) and (2, 1).' },
    { in: { mast: [2, 2], view: [0, 2], animals: [[2, 2], [5, 2], [2, 6], [4, 4], [0, 1]] }, out: 4, why: 'Between straight right and straight up there are three animals, two of them exactly on the edges. The one at the mast counts as well.' },
    { in: { mast: [5, 4], view: [0, -3], animals: [[8, 4], [6, 7], [1, 7], [1, 1], [6, 1]] }, out: 4, why: 'The view is 270 degrees wide. The five animals stand about 72 degrees apart, so one always falls into the blind quarter.' },
    { in: { mast: [1, 1], view: [4, 0], animals: [[3, 2], [5, 3], [7, 4], [2, 3]] }, out: 3, why: 'A view of 0 degrees is a single ray. Three animals stand on one.' },
  ],
  hidden: [
    { name: 'Everybody at the mast', in: { mast: [-4, 7], view: [5, 2], animals: [[-4, 7], [-4, 7], [-4, 7]] }, breaks: 'A list of directions that is empty. All three animals are seen, whatever the camera does.', catches: ['Forgets the animals at the mast'] },
    { name: 'A single animal', in: { mast: [2, 2], view: [1, 0], animals: [[-3, 5]] }, breaks: 'A window that compares the animal with itself and runs on. One is in sight here, not none and not two.' },
    { name: 'Right beside the mast', in: { mast: [4, 4], view: [1, 1], animals: [[5, 4], [1, 1], [4, 5], [1, 2], [2, 1]] }, breaks: 'Testing x or y alone for “at the mast”. (5, 4) shares its y and (4, 5) its x, but both have a direction. Best are the three at the lower left.' },
    { name: 'Two on the same ray', in: { mast: [0, 0], view: [3, 0], animals: [[2, -1], [-2, 1], [6, -3], [-1, -2]] }, breaks: 'A view of 0 degrees, and animals straight behind the camera. (2, −1) and (6, −3) share a ray, (−2, 1) is on the other side.', catches: ['Looks at lines instead of rays'] },
    { name: 'Straight ahead and straight behind', in: { mast: [1, 4], view: [-1000, 0], animals: [[3, 1], [-1, 7], [3, 6]] }, breaks: 'A view of exactly 180 degrees, where a cross product is 0. (3, 1) and (−1, 7) are on the two edges, with (3, 6) between them.', catches: ['Leaves out animals on the left edge', 'Compares rounded angles as they are'] },
    { name: 'Across the seam', in: { mast: [0, 0], view: [1, 1], animals: [[-5, 1], [-5, -1], [-6, 2], [3, 4], [4, 3]] }, breaks: 'Angles that jump from 180 to −180 degrees. The three animals on the left stand on both sides of this jump.', catches: ['Does not go over the seam'] },
    { name: 'A very wide view', in: { mast: [3, 3], view: [5, -1], animals: [[6, 4], [1, 9], [0, 2], [4, -2], [7, 3]] }, breaks: 'Taking the smaller angle between two arrows. This one is the long way round, almost 349 degrees, and holds everything.', catches: ['Takes the smaller angle of the view'] },
    { name: 'A bit more than half', in: { mast: [0, 0], view: [-3, -2], animals: [[4, 1], [-1, 3], [-3, -1], [1, -4], [-5, 2]] }, breaks: 'The same for a view of 214 degrees. From (4, 1) it reaches over (−1, 3) and (−5, 2) to (−3, −1).', catches: ['Takes the smaller angle of the view'] },
    { name: 'Exactly on the edge', in: { mast: [20, 30], view: [4, 3], animals: [[13, 26], [4, -7], [14, 23], [23, 22], [25, 32]] }, breaks: 'Comparing rounded angles. With the right edge at (13, 26) the left one runs exactly through (4, −7). Decimals may miss that by a hair.', catches: ['Leaves out animals on the left edge', 'Compares rounded angles as they are'] },
    { name: 'A hair’s breadth too wide', in: { mast: [-500000, -500000], view: [961, 939], animals: [[446856, -309607], [-24569, 197112]] }, breaks: 'Any tolerance for angles, even a quadrillionth. The second one stands just outside: the two products of the test differ by 1.', catches: ['Allows a tolerance for angles'] },
    { name: 'Three hundred narrow calls', size: 600, make: (r, n) => ({ mast: [-4, 6], view: [0, 1], animals: r.shuffle(range(0, n).map((i) => { const k = 499000 + (i >> 1); return i % 2 ? [-k - 4, k + 7] : [k - 4, k + 5] })) }), breaks: 'A tolerance again. Every animal on the right has 300 others close to its left edge, and exactly half of the 600 fit into one view.', catches: ['Allows a tolerance for angles'] },
    { name: 'Largest size, two narrow bundles', size: 100000, make: (r, n) => ({ mast: [0, 0], view: [0, 1], animals: r.shuffle(range(0, n).map((i) => { const k = 449000 + (i >> 1); return i % 2 ? [-k, k + 1] : [k, k - 1] })) }), want: ({ animals }) => animals.length / 2, breaks: 'Looking at all others for each animal, 10 billion looks. And a tolerance, once more: about half of the animals fit, not a few more.', catches: ['every-edge', 'Allows a tolerance for angles'] },
    { name: 'Largest size, four rays', size: 100000, make: (r, n) => ({ mast: [500, -700], view: [0, 1000], animals: r.list(n, () => { const k = r.int(1, 60000), [x, y] = r.pick([[-3, -7], [-3, -7], [7, -3], [7, -3], [3, 7], [-7, 3]]); return [500 + k * x, k * y - 700] }) }), want: ({ animals }) => { const c = [0, 0, 0, 0]; for (const [x, y] of animals) c[y < -700 ? (x < 500 ? 0 : 1) : x > 500 ? 2 : 3]++; return Math.max(c[0] + c[1], c[1] + c[2], c[2] + c[3], c[3] + c[0]) }, breaks: 'Thousands of animals in one direction, and those of the next ray exactly on the edge. Decimals miss the best of these edges by a hair.', catches: ['every-edge', 'Leaves out animals on the left edge', 'Compares rounded angles as they are'] },
    { name: 'Largest size, everything in view', size: 100000, make: (r, n) => ({ mast: [500000, -500000], view: [1000, -1], animals: [[-500000, -500000], [500000, 500000], ...r.list(n - 2, () => [r.int(-500000, 500000), r.int(-500000, 500000)])] }), want: ({ animals }) => animals.length, breaks: 'A view that is never full. The left edge goes once round the circle, and must not count anybody twice.', catches: ['every-edge'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Starting to count again at each animal. The views hold thousands of them, so that is far too much work.', catches: ['every-edge'] },
  ],
  random(r, n) {
    if (n) return { mast: [r.int(-1000, 1000), r.int(-1000, 1000)], view: [r.int(-1000, 1000), r.int(1, 1000)], animals: r.list(n, () => [r.int(-500000, 500000), r.int(-500000, 500000)]) }
    const mast = [r.int(2, 6), r.int(2, 6)]
    return { mast, view: r.pick([[1, 1], [0, 1], [0, 2], [-1, 1], [-3, 0], [0, -1], [-1, -1], [2, 1], [1, 3], [5, 0], [1, 2], [2, -1]]), animals: r.list(r.int(3, 7), () => (r.chance(0.08) ? mast : [r.int(0, 8), r.int(0, 8)])) }
  },
  worst: (n) => ({ mast: [0, 0], view: [-1, 1], animals: range(0, n).map((i) => { const w = (2 * Math.PI * ((i * 7919 + 1) % n)) / n; return [Math.round(499999 * Math.cos(w)), Math.round(499999 * Math.sin(w))] }) }),
  approaches: [{ code: { js: `
const lower = (x, y) => y < 0 || (y === 0 && x < 0);

function seen(p, q, [a, b]) {
  const x = p[0] * q[0] + p[1] * q[1], y = p[0] * q[1] - p[1] * q[0];
  if (lower(x, y) !== lower(a, b)) return lower(a, b);
  return x * b - y * a >= 0;
}

function mostInSight(mast, view, animals) {
  const ways = [];
  for (const animal of animals) {
    const x = animal[0] - mast[0], y = animal[1] - mast[1];
    if (x !== 0 || y !== 0) ways.push([x, y, Math.atan2(y, x)]);
  }
  const n = ways.length, here = animals.length - n;
  ways.sort((p, q) => p[2] - q[2]);                        //@ sort
  let most = 0, end = 0;
  for (let i = 0; i < n; i++) {
    while (end < i + n && seen(ways[i], ways[end % n], view)) {
      end++;                                               //@ widen
    }
    most = Math.max(most, end - i);                        //@ most
  }
  return here + most;                                      //@ end
}
` } }],
}
