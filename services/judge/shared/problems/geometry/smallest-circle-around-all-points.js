// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const show = (v) => String(Math.round(v * 100) / 100).replace('-', '−')
const name = ([x, y]) => `(${show(x)}, ${show(y)})`
const ring = (sq) => range(0, Math.floor(Math.sqrt(sq)) + 1).flatMap((x) => { const y = Math.round(Math.sqrt(sq - x * x)); return x * x + y * y !== sq ? [] : [[x, y], [-y, x], [-x, -y], [y, -x]] })
export default {
  level: 'very hard',
  sections: ['arrays'],
  call: {
    name: 'placeSiren',
    takes: { houses: { type: 'int[][]', label: 'Places of the houses', min: -1000, max: 1000, least: 1, upTo: 100000, wide: 2, most: 7 } },
    gives: 'double[]',
    valid({ houses }) { if (houses.some((p) => p.length !== 2)) return 'Every house needs exactly two numbers, x and y.' },
  },
  examples: [
    { in: { houses: [[8, 3], [4, 9], [9, 6], [4, 1], [12, 5]] }, out: [7, 5, 5], why: 'From (7, 5) the houses (4, 9), (4, 1) and (12, 5) are exactly 5 away. The other two are closer.' },
    { in: { houses: [[1, 2], [6, 6], [7, 10], [3, 7]] }, out: [4, 6, 5], why: 'Two houses are enough to hold the circle here: (1, 2) and (7, 10) are its opposite ends.' },
    { in: { houses: [[3, -2], [3, -2]] }, out: [3, -2, 0], why: 'Both houses have the same place. The siren stands there, and its reach is 0.' },
  ],
  hidden: [
    { name: 'A single house', in: { houses: [[-7, 12]] }, breaks: 'Starting with a pair. There is none, and the siren stands at the house with a reach of 0.', catches: ['Forgets circles on two houses'] },
    { name: 'Two houses', in: { houses: [[-3, 4], [4, -1]] }, breaks: 'Waiting for three houses. Here the siren stands halfway, at (0.5, 1.5), which is not a whole place.', catches: ['Forgets circles on two houses'] },
    { name: 'All on one line', in: { houses: [[-6, -4], [3, 2], [9, 6], [0, 0], [3, 2]] }, breaks: 'Dividing by 0. No circle runs through three places on one line, and the two at the ends hold the best one.', catches: ['Puts the siren at the average place'] },
    { name: 'A flat triangle', in: { houses: [[0, 0], [10, 1], [4, 3]] }, breaks: 'Always taking the circle through three houses. The third one lies inside the circle over the other two.', catches: ['Forgets circles on two houses'] },
    { name: 'One step aside', in: { houses: [[-1000, 0], [1000, 0], [1000, 1]] }, breaks: 'A generous allowance for rounding. The third house is only 0.0005 outside the circle over the first two, but the centre moves by 0.5.', catches: ['Moves the siren in smaller and smaller steps'] },
    { name: 'A square, each corner twice', in: { houses: [[1, 1], [7, 3], [5, 9], [-1, 7], [7, 3], [1, 1], [-1, 7], [5, 9]] }, breaks: 'Equal houses and four on one circle. A rounded value puts one of them a tiny bit outside, and a circle through equal places divides by 0.' },
    { name: 'Three that are nearly equally far apart', in: { houses: [[0, 0], [8, 1], [3, 7], [4, 3]] }, breaks: 'Taking the two farthest houses as opposite ends. Then the third corner lies far outside the circle.', catches: ['Takes the two houses farthest apart as the ends', 'Puts the siren in the middle of the box'] },
    { name: 'The corners of the largest valley', in: { houses: [[1000, 1000], [-1000, 1000], [-1000, -1000], [1000, -1000], [999, 3]] }, breaks: 'Rounding at large numbers. Four houses lie on the edge, and the reach is 1,414.2.', catches: ['Lets the circle grow towards the new house only'] },
    { name: 'Sixty on one circle', size: 60, make: (r, n) => ({ houses: r.shuffle(ring(801125)).slice(0, n) }), want: () => [0, 0, Math.sqrt(801125)], breaks: 'Any loop that waits until no house lies outside. All sixty lie on the edge, and rounding decides on which side.', catches: ['Lets the circle grow towards the new house only', 'Puts the siren at the average place'] },
    { name: 'Two hundred houses', size: 200, make: (r, n) => ({ houses: range(0, n).map(() => { const x = r.int(-300, 300), y = r.int(-300, 300); return [x + Math.round(y / 2) + 400, y - 200] }) }), breaks: 'Every guess about the middle. Most houses lie inside, and three at the corners decide.', catches: ['Puts the siren in the middle of the box', 'Puts the siren at the average place'], near: ['every-pair-and-three: python'] },
    { name: 'Largest size, from the middle outwards', size: 100000, make: (r, n) => ({ houses: range(0, n).map(() => { const w = r.int(0, 62831) / 10000, d = Math.sqrt(r.int(0, 1000000)) * 0.99; return [Math.round(d * Math.cos(w)), Math.round(d * Math.sin(w))] }).sort((a, b) => a[0] * a[0] + a[1] * a[1] - b[0] * b[0] - b[1] * b[1]) }), breaks: 'Putting the houses in without mixing them. In this order each new one tends to lie outside, and everything begins again.', catches: ['every-pair-and-three', 'Lets the circle grow towards the new house only'] },
    { name: 'Largest size, two at the ends', size: 100000, make: (r, n) => ({ houses: r.shuffle([[-1000, -1000], [1000, 1000], ...range(2, n).map(() => [r.int(-900, 900), r.int(-900, 900)])]) }), want: () => [0, 0, Math.sqrt(2000000)], breaks: 'Looking at all pairs. Two houses of 100,000 hold the circle alone, and 5 billion pairs are too many.', catches: ['every-pair-and-three'] },
    { name: 'Largest size, many on the edge', size: 100000, make: (r, n) => { const all = ring(801125); return { houses: r.shuffle(range(0, n).map((i) => (i < all.length ? all[i] : i % 3 ? r.pick(all) : [r.int(-600, 600), r.int(-600, 600)]))) } }, want: () => [0, 0, Math.sqrt(801125)], breaks: 'Comparing without any allowance. More than 60,000 houses lie on the edge, and each one that seems to be outside costs a full round.', catches: ['every-pair-and-three'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Too much work for each house. Most of them only need a single look.', catches: ['every-pair-and-three'] },
  ],
  random(r, n) {
    if (n) return { houses: range(0, n).map(() => [r.int(-1000, 1000), r.int(-1000, 1000)]) }
    return { houses: range(0, r.int(1, 7)).map(() => [r.int(0, 10), r.int(0, 9)]) }
  },
  worst: (n) => { const all = ring(801125); return { houses: range(0, n).map((i) => all[(i * 37) % all.length]) } },
  approaches: [{ code: { js: `
function through(a, b, c) {              // centre and squared radius
  const p = b[0] - a[0], q = b[1] - a[1], r = c[0] - a[0], s = c[1] - a[1];
  const d = 2 * (p * s - q * r), u = p * p + q * q, v = r * r + s * s;
  const x = (s * u - q * v) / d, y = (p * v - r * u) / d;
  return [a[0] + x, a[1] + y, x * x + y * y];
}

function over(a, b) {                    // a and b are opposite ends
  const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2;
  return [x, y, (a[0] - x) ** 2 + (a[1] - y) ** 2];
}

const outside = (c, p) => (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 > c[2] + 1e-8;

function placeSiren(houses) {
  const p = [...houses];
  for (let i = p.length - 1; i > 0; i--) {                   //@ mix
    const j = Math.floor(Math.random() * (i + 1));           //@ mix
    [p[i], p[j]] = [p[j], p[i]];                             //@ mix
  }
  let c = [p[0][0], p[0][1], 0];                             //@ begin
  for (let i = 0; i < p.length; i++) {
    if (!outside(c, p[i])) continue;                         //@ first
    c = [p[i][0], p[i][1], 0];                               //@ one
    for (let j = 0; j < i; j++) {
      if (!outside(c, p[j])) continue;                       //@ second
      c = over(p[i], p[j]);                                  //@ two
      for (let k = 0; k < j; k++) {
        if (!outside(c, p[k])) continue;                     //@ third
        c = through(p[i], p[j], p[k]);                       //@ three
      }
    }
  }
  return [c[0], c[1], Math.sqrt(c[2])];                      //@ done
}
` } }],
}
