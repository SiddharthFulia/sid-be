// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const name = ([a, b]) => `${a} to ${b}`
export default {
  level: 'medium',
  sections: ['search-trees'],
  call: {
    kind: 'class',
    name: 'HallPlan',
    takes: { calls: { type: 'calls', label: 'Requests, one after the other', min: 0, max: 1000000000, least: 1, upTo: 20000, most: 9 } },
    does: { book: { takes: { start: 'int', end: 'int' }, gives: 'bool' } },
    valid({ calls }) {
      const odd = calls.find(([, a, b]) => a >= b)
      if (odd) return `The booking from ${odd[1]} to ${odd[2]} has no length. The end has to come after the start.`
    },
  },
  examples: [
    { in: { calls: [['book', 9, 12], ['book', 14, 16], ['book', 11, 13], ['book', 12, 14], ['book', 19, 20], ['book', 18, 21], ['book', 16, 18], ['book', 6, 9]] }, out: [true, true, false, true, true, false, true, true], why: '11 to 13 would meet 9 to 12. As it was refused, 12 to 14 fits exactly into the gap. 18 to 21 lies all around 19 to 20.' },
    { in: { calls: [['book', 5, 8], ['book', 5, 8], ['book', 6, 7], ['book', 2, 6], ['book', 2, 5]] }, out: [true, false, false, false, true], why: 'The same time again, a part of it, and a time that reaches into it are refused. 2 to 5 ends just when the other one begins.' },
    { in: { calls: [['book', 10, 20], ['book', 30, 40], ['book', 15, 35], ['book', 20, 30], ['book', 0, 10]] }, out: [true, true, false, true, true], why: '15 to 35 meets both bookings. 20 to 30 fills the gap and touches both ends.' },
  ],
  hidden: [
    { name: 'One request', in: { calls: [['book', 3, 4]] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'Hour after hour', in: { calls: [['book', 1, 2], ['book', 2, 3], ['book', 3, 4], ['book', 4, 5], ['book', 5, 6]] }, breaks: 'Code that takes touching for a clash.', catches: ['Takes touching for a clash'] },
    { name: 'From late to early', in: { calls: [['book', 50, 60], ['book', 40, 50], ['book', 30, 41], ['book', 30, 40], ['book', 20, 30]] }, breaks: 'Code that asks only the neighbour before.', catches: ['Takes touching for a clash', 'Writes down refused requests too', 'Asks only the neighbour before'] },
    { name: 'All around everything', in: { calls: [['book', 10, 12], ['book', 20, 22], ['book', 30, 32], ['book', 5, 40], ['book', 12, 20]] }, breaks: 'Code that asks only whether start or end lies inside a booking.', catches: ['Takes touching for a clash', 'Asks only whether start or end lies inside a booking', 'Writes down refused requests too', 'Asks only the neighbour before'] },
    { name: 'Meets only the one before', in: { calls: [['book', 10, 20], ['book', 30, 40], ['book', 19, 25], ['book', 20, 25]] }, breaks: 'Code that writes down refused requests too.', catches: ['Takes touching for a clash', 'Writes down refused requests too'] },
    { name: 'Meets only the one after', in: { calls: [['book', 10, 20], ['book', 30, 40], ['book', 25, 31], ['book', 25, 30]] }, breaks: 'Code that asks only the neighbour before, or that writes down refused requests too.', catches: ['Takes touching for a clash', 'Writes down refused requests too', 'Asks only the neighbour before'] },
    { name: 'Same start, other end', in: { calls: [['book', 7, 9], ['book', 7, 8], ['book', 7, 15], ['book', 9, 10], ['book', 6, 7]] }, breaks: 'Code that takes touching for a clash, or that writes down refused requests too.', catches: ['Takes touching for a clash', 'Writes down refused requests too'] },
    { name: 'A refused one blocks nobody', in: { calls: [['book', 5, 10], ['book', 8, 30], ['book', 12, 14], ['book', 20, 25]] }, breaks: 'Code that writes down refused requests too.', catches: ['Writes down refused requests too'] },
    { name: 'Everybody asks a second time', in: { calls: [...[40, 10, 60, 25, 50, 5, 70, 30, 45, 20, 65, 15].map((x) => ['book', x, x + 3]), ...[5, 10, 15, 20, 25, 30, 40, 45, 50, 60, 65, 70].map((x) => ['book', x + 1, x + 2]), ['book', 33, 40]] }, breaks: 'Code that takes touching for a clash.', catches: ['Takes touching for a clash'] },
    { name: 'The whole time at once', in: { calls: [['book', 0, 1000000000], ['book', 5, 6], ['book', 999999999, 1000000000]] }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'Random, size 20,000', size: 20000, make: 'random', breaks: 'Code that asks only whether start or end lies inside a booking, or that asks only the neighbour before.', catches: ['Takes touching for a clash', 'Asks only whether start or end lies inside a booking', 'Asks only the neighbour before'], near: ['compare-with-every-booking'] },
    { name: 'Hardest, size 20,000', size: 20000, make: 'worst', breaks: 'Work that grows faster than it has to, on the input that makes the most of it.', near: ['compare-with-every-booking: python'] },
  ],
  random(r, n = r.int(4, 9)) {
    if (n > 9) return { calls: r.list(n, () => { const a = r.int(0, 990000000); return ['book', a, a + r.int(1, Math.ceil(400000000 / n))] }) }
    return { calls: r.list(n, () => { const a = r.int(0, 20); return ['book', a, a + r.int(1, 5)] }) }
  },
  worst: (n) => ({ calls: Array.from({ length: n }, (_, i) => ['book', 3 * (n - i), 3 * (n - i) + 2]) }),
  approaches: [{ code: { js: `
class HallPlan {
  constructor() {
    this.root = null;                               //@ begin
  }
  book(start, end) {
    let before = null, after = null, node = this.root;
    while (node) {                                  //@ walk
      if (start < node.start) {                     //@ walk
        after = node;
        node = node.left;
      } else {
        before = node;
        node = node.right;
      }
    }
    if (before && before.end > start) return false;   //@ before
    if (after && after.start < end) return false;     //@ after
    const booking = { start, end, lot: Math.random(), left: null, right: null };   //@ enter
    this.root = hangIn(this.root, booking);         //@ enter
    return true;                                    //@ enter
  }
}

function hangIn(node, booking) {
  if (!node) return booking;
  if (booking.start < node.start) {
    const up = node.left = hangIn(node.left, booking);
    if (up.lot <= node.lot) return node;
    node.left = up.right;
    up.right = node;
    return up;
  }
  const up = node.right = hangIn(node.right, booking);
  if (up.lot <= node.lot) return node;
  node.right = up.left;
  up.left = node;
  return up;
}
` } }],
}
