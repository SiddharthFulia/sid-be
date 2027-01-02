// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const some = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`
export default {
  level: 'very hard',
  sections: ['range-queries'],
  call: {
    name: 'edgingNeeded',
    takes: { beds: { type: 'int[][]', label: 'Flower beds', min: -1000000000, max: 1000000000, least: 1, upTo: 20000, wide: 4, most: 4 } },
    gives: 'long',
    valid({ beds }) {
      if (beds.some((s) => s.length !== 4)) return 'Every bed needs four numbers: left, bottom, right, top.'
      if (beds.some((s) => s[0] >= s[2] || s[1] >= s[3])) return 'Every bed needs left below right and bottom below top.'
    },
  },
  examples: [
    { in: { beds: [[1, 0, 5, 6], [3, 0, 8, 5], [8, 2, 10, 7]] }, out: 34, why: 'The three beds have 20, 20 and 14 metres of border, together 54. Inside the shape 20 of them are not needed.' },
    { in: { beds: [[0, 0, 7, 2], [0, 5, 7, 6], [0, 1, 1, 6], [5, 1, 7, 6]] }, out: 40, why: 'The four beds close in a piece of lawn of 4 by 3 metres. Outside there are 26 metres of edging, inside 14.' },
    { in: { beds: [[0, 0, 3, 4], [3, 0, 5, 4]] }, out: 18, why: 'The beds share a whole side and become one bed of 5 by 4. Nothing stands between them.' },
  ],
  hidden: [
    { name: 'A single bed', in: { beds: [[-3, -7, 2, -1]] }, breaks: 'A sweep that starts at 0. This bed lies below zero and needs 22 metres.' },
    { name: 'Only the corners touch', in: { beds: [[0, 3, 2, 5], [2, 0, 6, 3], [6, 3, 7, 4]] }, breaks: 'Treating a shared corner like a shared side. These beds meet in single points only, so each keeps its whole border.', catches: ['Measures the box around all beds'] },
    { name: 'The same bed four times', in: { beds: [[1, 1, 6, 4], [1, 1, 6, 4], [1, 1, 6, 4], [1, 1, 6, 4]] }, breaks: 'Taking away overlaps in pairs only. Four equal beds make six pairs, and then far too much is taken away.', catches: ['Takes away overlaps in pairs only', 'Adds up the borders of all beds'] },
    { name: 'One inside another', in: { beds: [[2, 2, 4, 5], [0, 0, 9, 7]] }, breaks: 'Counting edging in the middle of a bed. The small one lies completely inside the large one.', catches: ['Adds up the borders of all beds'] },
    { name: 'Two new ones at the end of the first', in: { beds: [[0, 0, 4, 6], [4, 0, 8, 2], [4, 2, 8, 6]] }, breaks: 'Letting a bed end before the next ones begin at the same place. For a moment there seems to be lawn, and 12 metres too many are counted.', catches: ['Lets beds end before others begin'] },
    { name: 'Side by side, but shifted', in: { beds: [[0, 0, 3, 4], [3, 2, 6, 8], [6, 1, 8, 3]] }, breaks: 'Touching sides of different heights. Only the part that both share needs no edging.', catches: ['Lets beds end before others begin', 'Measures the box around all beds'] },
    { name: 'One square metre of lawn', in: { beds: [[0, 0, 2, 1], [2, 0, 3, 2], [1, 2, 3, 3], [0, 1, 1, 3]] }, breaks: 'Forgetting lawn that is closed in. Four beds run round one square metre, which needs 4 metres of its own.', catches: ['Leaves out the lawn inside'] },
    { name: 'A frame that overlaps', in: { beds: [[0, 0, 9, 2], [0, 6, 9, 8], [0, 0, 2, 8], [7, 0, 9, 8]] }, breaks: 'Walking around the outside only. Inside there is a piece of lawn with 18 metres of border.', catches: ['Leaves out the lawn inside'] },
    { name: 'Three on top of each other', in: { beds: [[0, 2, 9, 5], [3, 0, 6, 8], [2, 1, 7, 7]] }, breaks: 'Taking away overlaps in pairs only. In the middle all three lie on one place, so too much goes away.', catches: ['Takes away overlaps in pairs only'] },
    { name: 'The largest garden', in: { beds: [[-1000000000, -1000000000, 1000000000, 999999999], [-5, -1000000000, 8, 1000000000]] }, breaks: 'Lengths in 32 bits. The edging is 8 billion metres long.', catches: ['Keeps lengths in 32 bits'] },
    { name: 'A hundred beds', size: 100, make: (r, n) => ({ beds: r.list(n, () => { const x = r.int(-40, 40), y = r.int(-40, 40); return [x, y, x + r.int(1, 25), y + r.int(1, 25)] }) }), breaks: 'A solution that only fits a few beds. Here dozens of edges lie on the same line, and single metres of lawn are left between the beds.', catches: ['Lets beds end before others begin', 'Leaves out the lawn inside', 'Takes away overlaps in pairs only'] },
    { name: 'Largest size, a lattice', size: 20000, make: (r, n) => { const k = n / 2, s = 50000, far = 1000000000; return { beds: r.shuffle(range(0, k).flatMap((i) => { const a = i * 4 * s - far; return [[-far, a, far, a + s], [a, -far, a + s, far]] })) } }, want: ({ beds }) => { const k = beds.length / 2; return 50000 * (4 * k * (4 * k + 1) - 4 * k * k) }, breaks: 'Following each piece of the border. There are almost 100 million pieces of lawn, each one closed in on its own.', catches: ['mark-the-cells: js, python, cpp', 'ask-at-each-edge', 'Keeps lengths in 32 bits', 'Leaves out the lawn inside'], near: ['mark-the-cells: java'] },
    { name: 'Largest size, stairs on all sides', size: 20000, make: (r, n) => ({ beds: range(0, n).map((i) => [-(i + 1) * 50000, -(n - i) * 50000, (i + 1) * 50000, (n - i) * 50000]) }), want: ({ beds }) => 8 * 50000 * beds.length, breaks: 'Going through all open beds at each edge. In the middle all 20,000 are open at the same time.', catches: ['mark-the-cells', 'ask-at-each-edge', 'Keeps lengths in 32 bits'] },
    { name: 'Largest size, one long staircase', size: 20000, make: (r, n) => ({ beds: r.shuffle(range(0, n).map((i) => [i * 90000 - 900000000, i * 80000 - 1000000000, (i + 1) * 90000 - 900000000, i * 80000 - 700000000])) }), want: ({ beds }) => 2 * (beds.length * 90000 + (beds.length - 1) * 80000 + 300000000), breaks: 'A wrong order of ends and beginnings. Each bed begins where the last one ends, a bit higher, and all of them become one.', catches: ['mark-the-cells: python', 'ask-at-each-edge', 'Lets beds end before others begin'], near: ['mark-the-cells: js, java, cpp'] },
    { name: 'Largest size, by chance', size: 20000, make: 'random', breaks: 'Cells between all edges, or all beds at each edge. That would be 1.6 billion cells, and as many looks.', catches: ['mark-the-cells', 'ask-at-each-edge', 'Keeps lengths in 32 bits'] },
  ],
  random(r, n) {
    if (n) return { beds: r.list(n, () => { const far = r.chance(0.02) ? 300000000 : 15000000, x = r.int(-1000000000, 990000000), y = r.int(-1000000000, 990000000); return [x, y, Math.min(1000000000, x + r.int(1, far)), Math.min(1000000000, y + r.int(1, far))] }) }
    return { beds: r.list(r.int(2, 4), () => { const x = r.int(0, 7), y = r.int(0, 6); return [x, y, r.int(x + 1, Math.min(9, x + 6)), r.int(y + 1, Math.min(8, y + 5))] }) }
  },
  worst: (n) => ({ beds: range(0, n).map((i) => [-(i + 1), -(n - i), i + 1, n - i]) }),
  approaches: [{ code: { js: `
function upright(beds) {
  const ys = [...new Set(beds.flatMap((b) => [b[1], b[3]]))].sort((p, q) => p - q);
  const place = new Map(ys.map((y, i) => [y, i]));
  let size = 1;
  while (size < ys.length - 1) size *= 2;
  const wide = new Array(2 * size).fill(0);      // length of the stretch of a node
  const count = new Array(2 * size).fill(0);     // beds noted at this node
  const length = new Array(2 * size).fill(0);    // covered part of its stretch
  for (let i = 0; i + 1 < ys.length; i++) wide[size + i] = ys[i + 1] - ys[i];       //@ build
  for (let i = size - 1; i > 0; i--) wide[i] = wide[2 * i] + wide[2 * i + 1];       //@ build

  function refresh(i) {
    if (count[i] > 0) length[i] = wide[i];
    else length[i] = i < size ? length[2 * i] + length[2 * i + 1] : 0;
  }
  function note(i, by) {
    count[i] += by;                                          //@ note
    refresh(i);
  }

  const edges = [];
  for (const [left, bottom, right, top] of beds) {
    edges.push([left, 0, bottom, top], [right, 1, bottom, top]);
  }
  edges.sort((p, q) => p[0] - q[0] || p[1] - q[1]);          //@ sort
  let sum = 0;
  for (const [x, ends, bottom, top] of edges) {
    const before = length[1], by = ends ? -1 : 1;
    const low = place.get(bottom) + size, high = place.get(top) + size;
    for (let l = low, r = high; l < r; l >>= 1, r >>= 1) {
      if (l & 1) note(l++, by);
      if (r & 1) note(--r, by);
    }
    for (let i = low >> 1; i > 0; i >>= 1) refresh(i);       //@ lift
    for (let i = (high - 1) >> 1; i > 0; i >>= 1) refresh(i);  //@ lift
    sum += Math.abs(length[1] - before);                     //@ add
  }
  return sum;
}

function edgingNeeded(beds) {
  let total = 0;                                             //@ total
  total += upright(beds);                                    //@ upright
  total += upright(beds.map(([l, b, r, t]) => [b, l, t, r]));  //@ level
  return total;                                              //@ end
}
` } }],
}
