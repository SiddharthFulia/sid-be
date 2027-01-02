// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const name = (p) => `(${p[0]}, ${p[1]})`.replaceAll('-', '−')
export default {
  level: 'easy',
  sections: ['sorting'],
  call: {
    name: 'widestCorner',
    takes: { marks: { type: 'int[][]', label: 'Places of the three marks', min: -20000000, max: 20000000, least: 3, upTo: 3, wide: 2, most: 3 } },
    gives: 'string',
    valid({ marks }) { if (marks.some((p) => p.length !== 2)) return 'Every mark needs exactly two numbers, x and y.' },
  },
  examples: [
    { in: { marks: [[1, 3], [6, 2], [9, 7]] }, out: 'blunt', why: 'The corner at (6, 2) is wider than a right angle. The other two are narrow.' },
    { in: { marks: [[2, 6], [8, 4], [4, 1]] }, out: 'pointed', why: 'All three corners are narrower than a right angle.' },
    { in: { marks: [[7, 5], [2, 3], [4, -2]] }, out: 'right', why: 'From (2, 3) it goes 5 across and 2 up to one mark, and 2 across and 5 down to the other. These two ways are at a right angle.' },
    { in: { marks: [[1, 0], [7, 4], [4, 2]] }, out: 'flat', why: 'All three marks lie on one line.' },
  ],
  hidden: [
    { name: 'A right angle at the last mark', in: { marks: [[5, 2], [-2, 13], [1, 1]] }, breaks: 'Looking at the first corner only. The right angle is at (1, 1), and its sides are roots that no decimal number holds exactly.', catches: ['Only looks at the first corner', 'Takes roots and squares them again'] },
    { name: 'A right angle that lies askew', in: { marks: [[0, 0], [1, 5], [-10, 2]] }, breaks: 'Roots again. The squares of the two short sides are 26 and 104, and together they make 130.', catches: ['Takes roots and squares them again'] },
    { name: 'On one line, out of order', in: { marks: [[-3, -1], [3, 3], [0, 1]] }, breaks: 'Forgetting that there may be no triangle. The mark in the middle comes last.', catches: ['Forgets marks on one line'] },
    { name: 'Two marks at one place', in: { marks: [[2, 5], [7, 1], [2, 5]] }, breaks: 'A side of length 0. By Pythagoras this looks like a right angle, but it is no triangle.', catches: ['Forgets marks on one line'] },
    { name: 'All three at one place', in: { marks: [[-4, 4], [-4, 4], [-4, 4]] }, breaks: 'The same with no side at all. Every sum is 0 here.', catches: ['Forgets marks on one line'] },
    { name: 'A thin triangle', in: { marks: [[-4193, -3727], [4184, 3719], [0, 0]] }, breaks: 'Telling flat ones by their lengths. The cross product is 1, so this is a triangle. But with rounded roots the two short sides together are as long as the long one.', catches: ['Finds flat ones by their lengths', 'Rounds the angles to whole degrees'] },
    { name: 'A thin one that stands upright', in: { marks: [[304, 2137173], [-195, -1370884], [0, 0]] }, breaks: 'A tolerance for marks on one line. The mark in the middle is less than a millionth off the line, and that is enough for a triangle.', catches: ['Finds flat ones by their lengths', 'Rounds the angles to whole degrees'] },
    { name: 'A thin one from end to end', in: { marks: [[346673, 120307], [-19398230, -18072190], [19887781, 18125032]] }, breaks: 'The same with the longest sides. The mark in the middle is about 0.00000002 off the line, and the cross product is still exactly 1.', catches: ['Finds flat ones by their lengths', 'Compares lengths instead of squares'] },
    { name: 'Wider by a hair', in: { marks: [[20000000, 1], [0, 0], [-1, 19999999]] }, breaks: 'Any angle with decimals. The corner at (0, 0) is wider than a right angle by less than a billionth of a degree.', catches: ['Rounds the angles to whole degrees', 'Compares lengths instead of squares'] },
    { name: 'Narrower by a hair', in: { marks: [[-1, 20000000], [19999999, 1], [0, 0]] }, breaks: 'A tolerance around the right angle. This one is narrower, and the squares differ by 2.', catches: ['Rounds the angles to whole degrees'] },
    { name: 'Just beyond 32 bits', in: { marks: [[0, 0], [50000, 1], [20000, 30000]] }, breaks: 'Squares in 32 bits. The one of the longest side is 2.5 billion and comes out negative.', catches: ['Keeps the squares in 32 bits'] },
    { name: 'A large right angle that lies askew', in: { marks: [[-79002, 60000], [1000, 0], [31000, 40001]] }, breaks: 'Squares in 32 bits again. They wrap around, and after sorting another side is the last one.', catches: ['Keeps the squares in 32 bits'] },
    { name: 'The largest plank', in: { marks: [[20000000, -20000000], [-20000000, 20000000], [-20000000, -20000000]] }, breaks: 'The largest square of a side, 3.2 quadrillion. The corner is exactly a right angle, and one wrong digit would change that.' },
  ],
  random(r) {
    const a = [r.int(0, 8), r.int(0, 8)], b = [r.int(0, 8), r.int(0, 8)], dice = r.int(1, 10)
    if (dice <= 2) { const k = r.pick([-1, 1, 2]); return { marks: r.shuffle([a, b, [a[0] - k * (b[1] - a[1]), a[1] + k * (b[0] - a[0])]]) } }
    if (dice === 3) { const k = r.int(-1, 3); return { marks: r.shuffle([a, b, [a[0] + k * (b[0] - a[0]), a[1] + k * (b[1] - a[1])]]) } }
    return { marks: [a, b, [r.int(0, 8), r.int(0, 8)]] }
  },
  worst: (n) => ({ marks: [[-n, 3], [n, -2], [5, 20000000]] }),
  approaches: [{ code: { js: `
// The dot product of the sides from a to b and from a to c
const dot = (a, b, c) => (b[0] - a[0]) * (c[0] - a[0]) + (b[1] - a[1]) * (c[1] - a[1]);

function widestCorner([a, b, c]) {
  const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);      //@ area
  if (area === 0) {
    return 'flat';                                           //@ flat
  }
  const corners = [dot(a, b, c), dot(b, c, a), dot(c, a, b)];                      //@ corner
  const least = Math.min(...corners);                        //@ least
  if (least === 0) {
    return 'right';                                          //@ right
  }
  if (least < 0) {
    return 'blunt';                                          //@ blunt
  }
  return 'pointed';                                          //@ pointed
}
` } }],
}
