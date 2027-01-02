// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const name = (p) => `(${p[0]}, ${p[1]})`.replaceAll('-', '−')
export default {
  level: 'easy',
  call: {
    name: 'howTheyLie',
    takes: {
      first: { type: 'int[]', label: 'First hoop', min: -20000000, max: 20000000, least: 3, upTo: 3, most: 3 },
      second: { type: 'int[]', label: 'Second hoop', min: -20000000, max: 20000000, least: 3, upTo: 3, most: 3 },
    },
    gives: 'string',
    valid({ first, second }) { if (first[2] < 1 || second[2] < 1) return 'A radius has to be at least 1.' },
  },
  examples: [
    { in: { first: [7, 6, 9], second: [4, 2, 3] }, out: 'inside', why: 'The middles are 5 apart. So the second hoop comes at most 5 + 3 = 8 away from the middle of the first one, and that one reaches 9 far.' },
    { in: { first: [1, 2, 4], second: [9, 8, 6] }, out: 'touch outside', why: 'The middles are 8 across and 6 up from each other, which is a distance of 10. That is exactly 4 + 6.' },
    { in: { first: [0, 0, 3], second: [4, 1, 2] }, out: 'cross', why: 'The distance is about 4.12. That is less than 3 + 2, and more than 3 − 2.' },
    { in: { first: [-2, 3, 2], second: [1, 7, 7] }, out: 'touch inside', why: 'The distance is 5, which is 7 − 2. The small hoop touches the large one from inside.' },
  ],
  hidden: [
    { name: 'The same hoop twice', in: { first: [-3, 8, 4], second: [-3, 8, 4] }, breaks: 'Testing for touching first. The distance is 0, and so is the difference of the radii, but the hoops share all places.', catches: ['Forgets equal circles'] },
    { name: 'One middle, two sizes', in: { first: [5, -1, 2], second: [5, -1, 9] }, breaks: 'Taking equal middles for equal hoops. The radii are different, so the small one lies inside.', catches: ['Takes equal middles for equal circles', 'Forgets circles that lie inside'] },
    { name: 'The first one is the small one', in: { first: [2, 2, 1], second: [0, 1, 8] }, breaks: 'Subtracting the radii in the given order. 1 − 8 is below 0, and no distance is smaller than that.', catches: ['Subtracts the second radius from the first', 'Forgets circles that lie inside'] },
    { name: 'Touching inside, small one first', in: { first: [7, 2, 3], second: [-5, -3, 16] }, breaks: 'The same for touching. The distance is 13, and that is 16 − 3.', catches: ['Subtracts the second radius from the first', 'Forgets circles that lie inside'] },
    { name: 'One middle inside, and still crossing', in: { first: [1, -2, 8], second: [4, 0, 6] }, breaks: 'Asking only where the middle is. The second one lies well inside the first hoop, 3.61 from its middle, but 3.61 + 6 is more than 8.', catches: ['Only asks whether the middle lies inside'] },
    { name: 'Two of the same size, one step apart', in: { first: [-3, 4, 5], second: [-2, 4, 5] }, breaks: 'The same with equal radii. Neither of the two can lie inside the other, however close the middles are.', catches: ['Only asks whether the middle lies inside'] },
    { name: 'Close, but apart', in: { first: [1, 1, 3], second: [5, 6, 3] }, breaks: 'Rounding the distance down. It is about 6.4, and the radii only make 6.', catches: ['Rounds the distance to a whole number'] },
    { name: 'Just beyond 32 bits', in: { first: [0, 0, 100], second: [65536, 65536, 200] }, breaks: 'Squares in 32 bits. Both of them become exactly 0 there, as if the hoops had one middle.', catches: ['Keeps the squares in 32 bits'] },
    { name: 'Crossing beyond 32 bits', in: { first: [0, 0, 40000], second: [50000, 0, 20000] }, breaks: 'The same with squares that turn negative. The distance of 50,000 lies between 20,000 and 60,000.', catches: ['Keeps the squares in 32 bits'] },
    { name: 'Touching at the far ends', in: { first: [-20000000, 8000000, 14000000], second: [10000000, -8000000, 20000000] }, breaks: 'Losing digits of large squares. The distance is 34,000,000, exactly the sum of both radii.' },
    { name: 'Apart by a hair', in: { first: [19999999, 1, 20000000], second: [-20000000, 0, 19999999] }, breaks: 'A usual tolerance for touching. The sum of the radii is 39,999,999, and the distance is larger by 0.0000000125.', catches: ['Allows a tolerance for touching', 'Rounds the distance to a whole number'] },
    { name: 'Crossing by a hair', in: { first: [-2000000, 5, 19999999], second: [16000000, 6, 1999999] }, breaks: 'The same from the other side. Here the distance is larger than the difference of the radii, 18,000,000, by 0.000000028.', catches: ['Allows a tolerance for touching', 'Rounds the distance to a whole number', 'Only asks whether the middle lies inside'] },
    { name: 'Inside by a hair', in: { first: [-2000000, 0, 18000002], second: [-1994000, -18000000, 1] }, breaks: 'A tolerance at the inner edge. To touch, the distance would have to be 18,000,001. It is less by 0.000000028.', catches: ['Allows a tolerance for touching', 'Rounds the distance to a whole number'] },
  ],
  random(r) {
    const [a, b, c] = r.pick([[3, 4, 5], [4, 3, 5], [6, 8, 10], [5, 12, 13], [0, 7, 7], [8, 0, 8]]), x = r.int(-4, 4), y = r.int(-4, 4), dice = r.int(1, 12), one = r.int(1, c - 1), turn = (p, q) => (r.chance(0.5) ? { first: p, second: q } : { first: q, second: p })
    if (dice === 1) return { first: [x, y, one], second: [x, y, one] }
    if (dice === 2) return turn([x, y, one], [x, y, one + r.int(1, 4)])
    if (dice <= 4) return turn([x, y, one], [x + a, y - b, c - one])
    if (dice <= 6) return turn([x, y, one], [x - a, y + b, c + one])
    if (dice <= 8) return turn([x, y, r.int(1, 2)], [x + r.int(-2, 2), y + r.int(-2, 2), r.int(6, 9)])
    return { first: [x, y, r.int(1, 7)], second: [r.int(-8, 8), r.int(-8, 8), r.int(1, 7)] }
  },
  worst: (n) => ({ first: [-n, 5, 20000000], second: [n, 9, 19999990] }),
  approaches: [{ code: { js: `
function howTheyLie([x, y, r], [u, v, s]) {
  const distance = (u - x) ** 2 + (v - y) ** 2;              //@ distance
  if (distance === 0 && r === s) {
    return 'equal';                                          //@ equal
  }
  const sum = (r + s) ** 2, gap = (r - s) ** 2;              //@ sum gap
  if (distance > sum) {
    return 'apart';                                          //@ apart
  }
  if (distance === sum) {
    return 'touch outside';                                  //@ touch
  }
  if (distance > gap) {
    return 'cross';                                          //@ cross
  }
  return distance === gap ? 'touch inside' : 'inside';       //@ inner
}
` } }],
}
