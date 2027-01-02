// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const name = (p) => `(${p[0]}, ${p[1]})`
export default {
  level: 'medium',
  sections: ['numbers'],
  call: {
    name: 'meetingPlace',
    takes: {
      first: { type: 'int[][]', label: 'Towns on the first line', min: -50000, max: 50000, least: 2, upTo: 2, wide: 2, most: 2 },
      second: { type: 'int[][]', label: 'Towns on the second line', min: -50000, max: 50000, least: 2, upTo: 2, wide: 2, most: 2 },
    },
    gives: 'long[]',
    valid({ first, second }) {
      if ([...first, ...second].some((p) => p.length !== 2)) return 'Every town needs exactly two numbers, x and y.'
      if ([first, second].some(([p, q]) => p[0] === q[0] && p[1] === q[1])) return 'The two towns of a line have to lie at different places.'
    },
  },
  examples: [
    { in: { first: [[1, 1], [5, 3]], second: [[2, 5], [8, 2]] }, out: [11, 2, 13, 4], why: 'They meet at (5.5, 3.25), which is 11/2 and 13/4. For the first line that is a little beyond its second town.' },
    { in: { first: [[0, 0], [4, 2]], second: [[1, 3], [7, 6]] }, out: [], why: 'Both rise by 1 for every 2 to the right, and the second one lies above the first. They never meet.' },
    { in: { first: [[-2, 5], [1, 3]], second: [[4, 1], [10, -3]] }, out: [0, 0, 0, 0], why: 'All four towns lie on one line. The two plans name different towns of the same railway.' },
    { in: { first: [[3, 7], [3, 2]], second: [[-1, 0], [4, 0]] }, out: [3, 1, 0, 1], why: 'The first line runs straight up at x = 3, the second along y = 0. In lowest terms 0 is 0 over 1.' },
  ],
  hidden: [
    { name: 'A common town', in: { first: [[2, 7], [6, 1]], second: [[9, 9], [6, 1]] }, breaks: 'Forgetting to shorten, or a bottom below 0. The place is the town (6, 1), but the formula gives −300 over −50 for its x.', catches: ['Does not shorten the fractions'] },
    { name: 'A cross at the centre of the map', in: { first: [[0, -4], [0, 9]], second: [[-3, 0], [8, 0]] }, breaks: 'A slope for the upright line, which would be 13 divided by 0. And 0 has to come out as 0 over 1, not as 0 over 143.', catches: ['Works with slopes and gives up on upright lines', 'Does not shorten the fractions'] },
    { name: 'Two upright lines', in: { first: [[4, 1], [4, 6]], second: [[7, 0], [7, 5]] }, breaks: 'Code that calls any two lines without a slope the same line. These two lie 3 apart.' },
    { name: 'One upright line, named twice', in: { first: [[4, 1], [4, 6]], second: [[4, -3], [4, 1]] }, breaks: 'Answering “they never meet” as soon as the bottom is 0. All four towns have x = 4, so it is one line.', catches: ['Says that equal lines never meet'] },
    { name: 'One line, four other towns', in: { first: [[0, 1], [2, 4]], second: [[10, 16], [-4, -5]] }, breaks: 'Comparing the towns to see whether the lines are the same. No town occurs twice here, and it is one line all the same.', catches: ['Says that equal lines never meet', 'Compares the towns to find equal lines'] },
    { name: 'The same road the other way', in: { first: [[-3, 8], [3, -4]], second: [[5, -8], [-1, 4]] }, breaks: 'Comparing the towns once more, or the two steps from town to town. The second plan runs along the same line, but backwards.', catches: ['Says that equal lines never meet', 'Compares the towns to find equal lines'] },
    { name: 'Below zero on both sides', in: { first: [[-2, -5], [-7, -1]], second: [[-6, -8], [-3, -1]] }, breaks: 'A minus sign that stays below the fraction line. The top has to carry it, and the bottom has to be above 0.', catches: ['Leaves the minus below the fraction line'] },
    { name: 'They meet far outside', in: { first: [[0, 0], [5, 1]], second: [[0, 3], [5, 3]] }, breaks: 'Treating the lines as if they ended at their towns. The place is (15, 3), three times as far as the first line was drawn.', catches: ['Ends the lines at their towns'] },
    { name: 'Nearly side by side', in: { first: [[-50000, -50000], [50000, 49999]], second: [[-50000, 50000], [49999, -49999]] }, breaks: 'Products in 32 bits. Each of the products reaches ten billion, and the numbers wrap around without a word.', catches: ['Keeps the products in 32 bits'] },
    { name: 'A hair’s breadth from parallel', in: { first: [[-50000, -50000], [50000, 49999]], second: [[-49999, -49998], [50000, 50000]] }, breaks: 'Comparing two slopes as decimal numbers. They are 0.99999 and 0.99998999990, and the lines do meet, only very far away.', catches: ['Keeps the products in 32 bits', 'Ends the lines at their towns'] },
    { name: 'Just above 32 bits', in: { first: [[0, 0], [2000, 1999]], second: [[0, 1999], [2001, 0]] }, breaks: 'Products in 32 bits again. Two steps multiplied give about 4 million, but that times 2,000 is 8 billion.', catches: ['Keeps the products in 32 bits'] },
    { name: 'The diagonals of the largest map', in: { first: [[-50000, -50000], [50000, 50000]], second: [[-50000, 50000], [50000, -50000]] }, breaks: 'The product of two steps, 10 billion, in 32 bits. The lines meet at 0 over 1 and 0 over 1.', catches: ['Does not shorten the fractions'] },
  ],
  random(r) {
    const one = () => [r.int(0, 9), r.int(0, 9)], other = (p) => { for (;;) { const q = one(); if (q[0] !== p[0] || q[1] !== p[1]) return q } }
    const p = one(), q = other(p), first = [p, q], u = one()
    if (r.chance(0.75)) return { first, second: [u, other(u)] }
    // Side by side, or the same line once more
    const [dx, dy] = [q[0] - p[0], q[1] - p[1]], k = r.pick([-1, 1, 2]), start = r.chance(0.5) ? p : u
    return { first, second: [[start[0] + dx, start[1] + dy], [start[0] + dx + k * dx, start[1] + dy + k * dy]] }
  },
  approaches: [{ code: { js: `
function lowest(top, bottom) {
  let a = Math.abs(top), b = Math.abs(bottom);
  while (b > 0) [a, b] = [b, a % b];
  return bottom < 0 ? [0 - top / a, 0 - bottom / a] : [top / a, bottom / a];
}

function meetingPlace([[px, py], [qx, qy]], [[ux, uy], [vx, vy]]) {
  const dx = qx - px, dy = qy - py, ex = vx - ux, ey = vy - uy;  //@ ways
  const gap = (ux - px) * ey - (uy - py) * ex;                //@ gap
  const turn = dx * ey - dy * ex;                             //@ turn
  if (turn === 0) {
    if (gap === 0) return [0, 0, 0, 0];                       //@ equal
    return [];                                                //@ never
  }
  const topX = px * turn + gap * dx;                          //@ place
  const topY = py * turn + gap * dy;                          //@ place
  return [...lowest(topX, turn), ...lowest(topY, turn)];      //@ shorten
}
` } }],
}
