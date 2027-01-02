// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const say = (v) => String(Math.round(v * 100) / 100).replace('-', '−')
const name = ([x, y]) => `(${say(x)}, ${say(y)})`
export default {
  level: 'medium',
  call: {
    name: 'wholePlate',
    takes: {
      a: { type: 'int[]', label: 'First place on the rim', min: -1000, max: 1000, least: 2, upTo: 2, most: 2 },
      b: { type: 'int[]', label: 'Second place', min: -1000, max: 1000, least: 2, upTo: 2, most: 2 },
      c: { type: 'int[]', label: 'Third place', min: -1000, max: 1000, least: 2, upTo: 2, most: 2 },
    },
    gives: 'double[]',
  },
  examples: [
    { in: { a: [6, 10], b: [13, 3], c: [-11, 3] }, out: [1, -2, 13], why: 'From (1, −2) it is 5 across and 12 up to the first place, and 12 across and 5 up to both others. Each time that makes 13, because 25 + 144 = 169.' },
    { in: { a: [2, 1], b: [6, 3], c: [-4, -2] }, out: [], why: 'All three lie on the line that goes up by 1 for every 2 steps to the right. A circle meets a line in two places at most.' },
    { in: { a: [1, 2], b: [4, 4], c: [9, 3] }, out: [5.5, -1.5, Math.sqrt(32.5)], why: 'The three are close together on the upper part of the rim. Seen from (5.5, −1.5), the squares of the two ways add up to 32.5 for each of them, and the root of that is about 5.70.' },
  ],
  hidden: [
    { name: 'One side upright, one level', in: { a: [-4, 3], b: [-4, 13], c: [20, 3] }, breaks: 'Working with slopes. An upright side has none, and a level one has a middle line without a slope.', catches: ['Divides by differences to get slopes'] },
    { name: 'The first side is level', in: { a: [-7, 4], b: [5, 4], c: [2, -3] }, breaks: 'The same for the middle line of the first two places, which is upright here.', catches: ['Divides by differences to get slopes'] },
    { name: 'The second side is upright', in: { a: [-4, 1], b: [6, 7], c: [6, -5] }, breaks: 'The same for the last two places.', catches: ['Divides by differences to get slopes'] },
    { name: 'A very flat piece', in: { a: [0, 0], b: [10, 1], c: [20, 0] }, breaks: 'Expecting the centre between the places. It is far outside of them, at (10, −49.5).', catches: ['Takes the farthest two as ends of a diameter', 'Takes the mean of the three places'] },
    { name: 'Spread around the rim', in: { a: [-7, 3], b: [5, 8], c: [2, -6] }, breaks: 'Taking half of the largest distance as the radius. The third place would be outside.', catches: ['Takes the farthest two as ends of a diameter'] },
    { name: 'All in one place', in: { a: [4, -2], b: [4, -2], c: [4, -2] }, breaks: 'Dividing by 0. Very many circles go through one place.', catches: ['Forgets places on one line'] },
    { name: 'The first and the last are the same', in: { a: [5, 1], b: [-3, 2], c: [5, 1] }, breaks: 'Looking for equal neighbours only. Through two places there are very many circles as well.', catches: ['Forgets places on one line'] },
    { name: 'The first two are the same', in: { a: [2, 7], b: [2, 7], c: [-1, 0] }, breaks: 'A middle line between two places that are one. It has no direction.', catches: ['Forgets places on one line'] },
    { name: 'One above the other', in: { a: [6, -9], b: [6, 4], c: [6, 0] }, breaks: 'Comparing slopes to find places on one line. Here all of them would be a division by 0.', catches: ['Forgets places on one line'] },
    { name: 'On a long slanting line', in: { a: [-999, -1000], b: [0, -1], c: [999, 998] }, breaks: 'Forgetting this case for large numbers, or losing it by rounding.', catches: ['Forgets places on one line'] },
    { name: 'The largest numbers', in: { a: [-1000, -1000], b: [1000, -900], c: [-900, 1000] }, breaks: 'Products of more than 2 billion in 32 bits.', catches: ['Keeps the products in 32 bits'] },
    { name: 'The opposite corner first', in: { a: [1000, 1000], b: [-1000, 940], c: [880, -1000] }, breaks: 'The same with the other signs.', catches: ['Keeps the products in 32 bits'] },
    { name: 'Nearly on one line', in: { a: [-1000, -1000], b: [999, 1000], c: [0, 0] }, breaks: 'Calling this a line. The radius is almost 3 million, but there is exactly one circle.', catches: ['Takes nearly straight for straight'] },
    { name: 'As close to a line as it gets', in: { a: [-800, -500], b: [797, 487], c: [187, 110] }, breaks: 'A tolerance for “on one line”, or dividing before the end. The triangle has an area of one half, and the radius is about 780 million.', catches: ['Takes nearly straight for straight'] },
    { name: 'The same in a mirror', in: { a: [-487, 797], b: [500, -800], c: [-110, 187] }, breaks: 'The same with the centre on the other side.', catches: ['Takes nearly straight for straight'] },
  ],
  random(r) {
    const spot = (k) => [r.int(-k, k), r.int(-k, k)], dice = r.int(1, 10), a = spot(9)
    if (dice === 1) return { a, b: spot(9), c: [...a] }
    if (dice <= 3) { const [x, y] = spot(4), k = r.pick([-2, -1, 2, 3]); return { a, b: [a[0] + x, a[1] + y], c: [a[0] + k * x, a[1] + k * y] } }
    const k = r.pick([9, 9, 20, 1000])
    return { a, b: spot(k), c: spot(k) }
  },
  worst: (n) => ({ a: [-1000, n % 1000], b: [1000, -1000], c: [999, 1000] }),
  approaches: [{ code: { js: `
function wholePlate(a, b, c) {
  const u = b[0] - a[0], v = b[1] - a[1];                    //@ move
  const p = c[0] - a[0], q = c[1] - a[1];                    //@ move
  const d = 2 * (u * q - v * p);                             //@ line
  if (d === 0) return [];                                    //@ none
  const s = u * u + v * v, t = p * p + q * q;                //@ squares
  const x = (q * s - v * t) / d, y = (u * t - p * s) / d;    //@ solve
  return [a[0] + x, a[1] + y, Math.hypot(x, y)];             //@ back
}
` } }],
}
