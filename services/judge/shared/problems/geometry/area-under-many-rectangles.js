// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  call: {
    name: 'dryArea',
    takes: { sheets: { type: 'int[][]', label: 'Plastic sheets', min: -30000000, max: 30000000, least: 1, upTo: 5000, wide: 4, most: 4 } },
    gives: 'long',
    valid({ sheets }) {
      if (sheets.some((s) => s.length !== 4)) return 'Every sheet needs four numbers: left, bottom, right, top.'
      if (sheets.some((s) => s[0] >= s[2] || s[1] >= s[3])) return 'Every sheet needs left below right and bottom below top.'
    },
  },
  examples: [
    { in: { sheets: [[0, 2, 4, 6], [2, 4, 7, 8], [5, 1, 9, 5]] }, out: 46, why: 'The sheets have 16, 20 and 16 square metres, together 52. Two overlaps of 4 and 2 were counted twice.' },
    { in: { sheets: [[0, 0, 4, 4], [2, 1, 6, 5], [1, 2, 5, 6]] }, out: 31, why: 'In the middle all three lie on top of each other. Those metres count once as well.' },
    { in: { sheets: [[0, 0, 3, 2], [1, 4, 4, 6]] }, out: 12, why: 'Between the two sheets there is a gap in which the ground gets wet.' },
  ],
  cases: [
    { name: 'A single sheet', in: { sheets: [[-3, -2, 4, 1]] } },
    { name: 'Four times the same sheet', in: { sheets: [[1, 1, 6, 4], [1, 1, 6, 4], [1, 1, 6, 4], [1, 1, 6, 4]] } },
    { name: 'A frame with a hole in the middle', in: { sheets: [[0, 0, 9, 2], [0, 6, 9, 8], [0, 0, 2, 8], [7, 0, 9, 8]] } },
    { name: 'Like a cross', in: { sheets: [[0, 3, 9, 5], [3, 0, 5, 8]] } },
    { name: 'One ends where the next begins', in: { sheets: [[0, 0, 3, 4], [3, 0, 6, 4], [6, 2, 8, 6]] } },
    { name: 'Two short ones on a long one', in: { sheets: [[0, 0, 9, 3], [1, 1, 3, 6], [5, 1, 8, 6]] } },
    { name: 'All below zero', in: { sheets: [[-9, -8, -4, -5], [-6, -9, -2, -6], [-8, -7, -1, -4]] } },
    { name: 'Three with a gap that closes', in: { sheets: [[0, 0, 8, 2], [0, 5, 8, 7], [3, 1, 5, 6]] } },
    { name: 'The largest ground, and a narrow strip', in: { sheets: [[-30000000, -30000000, 30000000, 29999999], [-7, -30000000, 7, 30000000]] } },
  ],
  large: [150, 5000],
  random(r, n) {
    if (n) return { sheets: r.list(n, () => { const far = r.chance(0.02) ? 9000000 : 400000, x = r.int(-30000000, 29000000), y = r.int(-30000000, 29000000); return [x, y, Math.min(30000000, x + r.int(1, far)), Math.min(30000000, y + r.int(1, far))] }) }
    return { sheets: r.list(r.int(1, 4), () => { const x = r.int(0, 7), y = r.int(0, 6); return [x, y, r.int(x + 1, Math.min(9, x + 6)), r.int(y + 1, Math.min(8, y + 5))] }) }
  },
  worst(n) {
    const k = Math.floor(30000000 / n)
    return { sheets: range(0, n).map((i) => [-(i + 1) * k, -(n - i) * k, (i + 1) * k, (n - i) * k]) }
  },
  approaches: [{ code: { js: `
function dryArea(sheets) {
  const ys = [...new Set(sheets.flatMap((s) => [s[1], s[3]]))].sort((a, b) => a - b);   //@ build
  const place = new Map(ys.map((y, i) => [y, i]));
  const count = new Array(4 * ys.length).fill(0);    // sheets noted at this node
  const length = new Array(4 * ys.length).fill(0);   // covered part of its stretch

  function change(node, lo, hi, a, b, by) {  // node stands for ys[lo] to ys[hi]
    if (a <= lo && hi <= b) {
      count[node] += by;                     //@ note
    } else {
      const mid = (lo + hi) >> 1;
      if (a < mid) change(2 * node, lo, mid, a, b, by);
      if (b > mid) change(2 * node + 1, mid, hi, a, b, by);
    }
    if (count[node] > 0) length[node] = ys[hi] - ys[lo];   //@ full
    else if (hi - lo === 1) length[node] = 0;//@ bare
    else length[node] = length[2 * node] + length[2 * node + 1];   //@ sum
  }

  const events = [];
  for (const [left, bottom, right, top] of sheets) {
    events.push([left, 1, place.get(bottom), place.get(top)]);
    events.push([right, -1, place.get(bottom), place.get(top)]);
  }
  events.sort((p, q) => p[0] - q[0]);        //@ sort
  let area = 0, before = events[0][0];
  for (const [x, by, a, b] of events) {
    area += (x - before) * length[1];        //@ add
    change(1, 0, ys.length - 1, a, b, by);
    before = x;
  }
  return area;                               //@ end
}
` } }],
}
