// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (p) => `(${p[0]}, ${p[1]})`.replaceAll('-', '−')
const quarter = ([x, y], [a, b, side]) => [a - side * (y - b) + 0, b + side * (x - a) + 0]
export default {
  level: 'easy',
  sections: ['matrices'],
  call: {
    name: 'moveLamp',
    takes: {
      lamp: { type: 'int[]', label: 'Place of the lamp', min: -1000000, max: 1000000, least: 2, upTo: 2, most: 2 },
      turns: { type: 'int[][]', label: 'Turns', min: -1000000, max: 1000000, least: 0, upTo: 100000, wide: 3, most: 4 },
    },
    gives: 'long[]',
    valid({ turns }) {
      if (turns.some((t) => t.length !== 3)) return 'Every turn needs three numbers: a, b and side.'
      if (turns.some((t) => Math.abs(t[2]) !== 1)) return 'The side has to be 1 or -1.'
    },
  },
  examples: [
    { in: { lamp: [4, 1], turns: [[2, 2, 1], [6, 3, -1], [7, 8, 1]] }, out: [9, 8], why: 'The lamp goes from (4, 1) to (3, 4), then to (7, 6), and the last turn brings it to (9, 8).' },
    { in: { lamp: [-2, 5], turns: [[1, 1, -1], [1, 1, -1]] }, out: [4, -3], why: 'Two quarters around the same peg are half a turn. The lamp ends exactly on the other side of (1, 1).' },
    { in: { lamp: [6, -4], turns: [] }, out: [6, -4], why: 'Nobody turns the chest, so the lamp stays where it is.' },
  ],
  hidden: [
    { name: 'The peg at (0, 0)', in: { lamp: [5, -2], turns: [[0, 0, 1]] }, breaks: 'Overwriting x and then using it for y. That gives (2, 2) instead of (2, 5).', catches: ['Overwrites x too early', 'Turns to the wrong side'] },
    { name: 'The lamp stands on the peg', in: { lamp: [3, 7], turns: [[3, 7, -1], [3, 7, 1]] }, breaks: 'Moving a lamp that is right on the peg. Its way from the peg is 0, whatever the turn is.', catches: ['Forgets to go back from the peg'] },
    { name: 'Four quarters', in: { lamp: [-6, 2], turns: [[1, -3, -1], [1, -3, -1], [1, -3, -1], [1, -3, -1]] }, breaks: 'A small mistake that adds up. Four quarters around one peg bring the lamp back to (−6, 2).', catches: ['Overwrites x too early'] },
    { name: 'There and back', in: { lamp: [9, 4], turns: [[-2, 5, 1], [8, -1, -1]] }, breaks: 'Cancelling a left turn with a right one. Around two different pegs they shift the lamp.', catches: ['Cancels left and right turns'] },
    { name: 'Only to the right', in: { lamp: [0, 3], turns: [[4, -4, -1]] }, breaks: 'Left and right taken for each other. To the left the lamp would end at (−3, −8).', catches: ['Turns to the wrong side', 'Always turns around (0, 0)'] },
    { name: 'Corners of the floor', in: { lamp: [-1000000, 1000000], turns: [[1000000, -1000000, 1], [-1000000, 1000000, -1]] }, breaks: 'The largest places. Already the first turn brings the lamp to (−1,000,000, −3,000,000), far off the floor.', catches: ['Cancels left and right turns'] },
    { name: 'A thousand turns', size: 1000, make: (r, n) => ({ lamp: [17, -5], turns: range(0, n).map(() => [r.int(-50, 50), r.int(-50, 50), r.pick([1, -1])]) }), breaks: 'Sine and cosine. The cosine of a quarter turn comes out as 0.00000000000000006, and a number that is cut off then loses 1 here and there.', catches: ['Cuts off the results of sine and cosine'] },
    { name: 'Just beyond 32 bits', size: 1200, make: (r, n) => ({ lamp: [0, 0], turns: range(0, n).map((i) => (i % 2 ? [-1000000, 1000000, -1] : [1000000, -1000000, 1])) }), breaks: 'Places in 32 bits. Each pair of turns shifts the lamp by 4,000,000 to the left. After 600 pairs that is 2.4 billion.', catches: ['Keeps the place in 32 bits'] },
    { name: 'Largest size, always further away', size: 100000, make: (r, n) => ({ lamp: [1000000, -1000000], turns: range(0, n).map((i) => (i % 2 ? [-1000000, -1000000, -1] : [1000000, 1000000, 1])) }), breaks: 'Places in 32 bits. Here each pair of turns shifts the lamp down by 4,000,000, and there are 50,000 pairs.', catches: ['Keeps the place in 32 bits'] },
    { name: 'Largest size, in half turns', size: 100000, make: (r, n) => ({ lamp: [7, -7], turns: range(0, n).map((i) => (i % 4 < 2 ? [1000000, 1000000, 1] : [-1000000, -1000000, 1])) }), want: ({ turns }) => { let p = [7, -7]; for (let k = 0; k < turns.length % 4; k++) p = quarter(p, [1000000, 1000000, 1]); const all = Math.floor(turns.length / 4) * 4000000; return turns.length % 4 === 0 ? [p[0] - all, p[1] - all] : undefined }, breaks: 'Turns that only go to the left and still carry the lamp away. Two quarters around each of two pegs shift it by 4,000,000 to the left and down.', catches: ['Keeps the place in 32 bits', 'Cancels left and right turns'] },
    { name: 'Largest size, around one peg', size: 100000, make: (r, n) => ({ lamp: [-999, 123456], turns: range(0, n).map(() => [777, -777, 1]) }), want: ({ turns }) => { let p = [-999, 123456]; for (let k = 0; k < turns.length % 4; k++) p = quarter(p, turns[0]); return p }, breaks: 'Mistakes that add up. 100,000 quarters are 25,000 full rounds, so the lamp is back where it was.', catches: ['Overwrites x too early', 'Cuts off the results of sine and cosine'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'A mistake in only one of the cases. Here are turns to both sides, pegs in all four corners, and a lamp far off the floor.', catches: ['Cancels left and right turns', 'Cuts off the results of sine and cosine'] },
  ],
  random(r, n) {
    if (n) return { lamp: [r.int(-1000000, 1000000), r.int(-1000000, 1000000)], turns: range(0, n).map(() => [r.int(-1000000, 1000000), r.int(-1000000, 1000000), r.pick([1, -1])]) }
    return { lamp: [r.int(-6, 9), r.int(-6, 9)], turns: range(0, r.int(1, 4)).map(() => [r.int(-5, 9), r.int(-5, 9), r.pick([1, -1])]) }
  },
  worst: (n) => ({ lamp: [3, 5], turns: range(0, n).map((i) => [(i * 37) % 1001, (i * 53) % 997, i % 3 ? 1 : -1]) }),
  approaches: [{ code: { js: `
function moveLamp(lamp, turns) {
  let u = 0, v = 0, quarters = 0;        // where (0, 0) goes           //@ begin
  for (const [a, b, side] of turns) {
    quarters = (quarters + side + 4) % 4;                    //@ count
    if (side === 1) {
      [u, v] = [a + b - v, b - a + u];                       //@ left
    } else {
      [u, v] = [a - b + v, b + a - u];                       //@ right
    }
  }
  let [x, y] = lamp;                                         //@ lamp
  for (let k = 0; k < quarters; k++) {
    [x, y] = [-y, x];                                        //@ turn
  }
  return [u + x, v + y];                                     //@ end
}
` } }],
}
