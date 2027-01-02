// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const one = (v) => Math.round(v * 10) / 10 + 0
const name = (p) => `(${p.map(one).join(', ')})`.replaceAll('-', '−')
const cross = (a, b) => a[0] * b[1] - a[1] * b[0]
const less = (a, b) => [a[0] - b[0], a[1] - b[1]]
function roundField(n, far) {
  const s = Math.ceil(Math.sqrt(n / 1.8)) + 2, steps = [], common = (a, b) => { while (b) [a, b] = [b, a % b]; return Math.abs(a) }
  for (let x = -s; x <= s; x++) for (let y = 0; y <= s; y++) if ((y > 0 || x > 0) && common(x, y) === 1) steps.push([x, y])
  const half = steps.sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2 || a[0] - b[0]).slice(0, Math.ceil(n / 2)), all = [...half, ...half.map(([x, y]) => [-x, -y])].sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]))
  let x = 0, y = 0
  const way = all.map(([u, v]) => [(x += u), (y += v)]), low = [0, 1].map((k) => way.reduce((m, p) => Math.min(m, p[k]), 1e9)), high = [0, 1].map((k) => way.reduce((m, p) => Math.max(m, p[k]), -1e9)), grow = [0, 1].map((k) => Math.max(1, Math.floor((2 * far) / (high[k] - low[k]))))
  return way.map((p) => p.map((v, k) => (v - low[k]) * grow[k] - Math.floor(((high[k] - low[k]) * grow[k]) / 2))).slice(0, Math.max(3, n))
}
function hull(points) {
  const order = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (list) => { const o = []; for (const p of list) { while (o.length > 1 && cross(less(o.at(-1), o.at(-2)), less(p, o.at(-2))) <= 0) o.pop(); o.push(p) } return o.slice(0, -1) }
  return [...half(order), ...half(order.reverse())]
}
const turned = (r, field) => { const k = r.int(0, field.length - 1), out = [...field.slice(k), ...field.slice(0, k)]; return r.chance(0.5) ? out.reverse() : out }
export default {
  level: 'very hard',
  sections: ['two-pointers', 'binary-search'],
  call: {
    name: 'shortestHedge',
    takes: { corners: { type: 'int[][]', label: 'Corners of the field', min: -10000000, max: 10000000, least: 3, upTo: 100000, wide: 2, most: 7 } },
    gives: 'double',
    valid({ corners }) {
      if (corners.some((p) => p.length !== 2)) return 'Every corner needs exactly two numbers, x and y.'
      const n = corners.length
      let left = false, right = false, swings = 0, last = 0, start = 0
      for (let i = 0; i < n; i++) {
        const a = corners[i], b = corners[(i + 1) % n], c = corners[(i + 2) % n], p = less(b, a), q = less(c, b), t = cross(p, q), way = Math.sign(p[0])
        if (t > 0) left = true; else if (t < 0) right = true
        else if (p[0] * q[0] + p[1] * q[1] <= 0) return 'The corners have to be different and go once around the field.'
        if (way) { if (last && way !== last) swings++; last = way; start ||= way }
      }
      if (left && right) return 'The field must not have a dent.'
      if (!left && !right) return 'The corners must not all lie on one line.'
      if (swings + (last !== start) > 2) return 'The corners must go around the field only once.'
    },
  },
  examples: [
    { in: { corners: [[0, 5], [2, 2], [6, 0], [14, 9], [6, 8]] }, out: 6.156315215, why: 'The hedge goes from about (8, 2.2) to (4.2, 7.1), and 30 lies on each side. A hedge straight up needs 7.75, and one that begins at a corner at least 7.45.' },
    { in: { corners: [[0, 0], [12, 0], [12, 5]] }, out: 3.464101615, why: 'The hedge cuts off the sharp corner (0, 0). Both of its ends are 8.83 away from there. The sister at the sharp corner gets 15, the other one too.' },
    { in: { corners: [[-3, 2], [3, 2], [9, 2], [9, -1], [-3, -1]] }, out: 3, why: 'In a long field the hedge goes straight across, from (3, 2) to (3, -1). The corners are given with the clock, and (3, 2) lies flat on a side.' },
  ],
  hidden: [
    { name: 'A leaning field', in: { corners: [[0, 0], [9, 2], [12, 8], [3, 6]] }, breaks: 'Dividing by the turn between the two sides. Here they lie side by side in pairs, and their lines never meet.', catches: ['Only cuts straight across or straight up', 'Only cuts through a corner', 'Tries every whole degree'] },
    { name: 'Narrow on the left, wide on the right', in: { corners: [[0, 3], [14, 0], [14, 9], [0, 4]] }, breaks: 'Giving both sisters the same length of edge. On the wide side the same area needs less of it.', catches: ['Halves the way round, not the area', 'Takes the shortest cut through the centre of gravity'] },
    { name: 'Two lowest places', in: { corners: [[0, 0], [6, 0], [13, 5], [3, 11]] }, breaks: 'Stopping as soon as the length rises again. On half a turn it can fall and rise several times.', catches: ['Stops where the length rises again'] },
    { name: 'The best one comes last', in: { corners: [[0, 6], [4, 5], [5, 5], [7, 14]] }, breaks: 'Ending the turn too early. It is complete only when the near end has reached the place where the far end began, and that is in the middle of a side.', catches: ['Stops where the length rises again'] },
    { name: 'Both ends at a corner at once', in: { corners: [[0, 0], [6, 0], [9, 5], [6, 10], [0, 10], [-3, 5]] }, breaks: 'Two corners that lie opposite each other. The hedge from the one ends exactly at the other, so both ends change their side in the same moment.' },
    { name: 'A needle', in: { corners: [[-10000000, -10000000], [10000000, 9999940], [10000000, 10000000]] }, breaks: 'Two sides with almost the same direction. The field is 28 million long, and the hedge only 30.', catches: ['Only cuts straight across or straight up', 'Halves the way round, not the area', 'Takes the shortest cut through the centre of gravity'] },
    { name: 'The largest square', in: { corners: [[-10000000, -10000000], [10000000, -10000000], [10000000, 10000000], [-10000000, 10000000]] }, breaks: 'Areas in 32 bits. Twice the area is 800,000,000,000,000 here.' },
    { name: 'Twenty-one valleys', in: { corners: [[9950008, 998667], [9212803, 3888991], [7658723, 6429927], [5422221, 8402352], [2703254, 9627690], [-253528, 9996786], [-3188470, 9478062], [-5841291, 8116607], [-7974305, 6034108], [-9398328, 3416348], [-9987785, 494113], [-9689729, -2471668], [-8530868, -5217691], [-6614548, -7499850], [-4108856, -9116869], [-1240654, -9922740], [1739781, -9847495], [4566641, -8896392], [6984709, -7156384], [8783840, -4779555], [9802295, -1978640]] }, breaks: 'Turning in coarse steps and then searching finely round the best one. The length falls and rises 21 times, and the lowest valley does not look lowest from afar.', catches: ['Only cuts through a corner', 'Tries every whole degree'] },
    { name: 'Three hundred corners', size: 300, make: (r, n) => ({ corners: turned(r, roundField(Math.max(3, n), 1000)) }), breaks: 'Many short sides. The best hedge lies between some two of them, and no corner is exactly there.', catches: ['Only cuts through a corner', 'Tries every whole degree'] },
    { name: 'Largest size, almost round', size: 100000, make: 'worst', breaks: 'Walking half round from each corner. That makes 5 billion steps.', catches: ['walk-from-each-corner'] },
    { name: 'Largest size, flat corners only', size: 100000, make: (r, n) => { const m = Math.max(1, Math.floor((n - 2) / 2)), step = Math.floor(20000000 / m), low = range(0, m + 1).map((i) => [i * step - 10000000, -7]), high = range(0, n - m - 1).map((i) => [(n - m - 2 - i) * step - 10000000, 6]); return { corners: turned(r, [...low, ...high.slice(Math.max(0, high.length - m - 1))]) } }, want: () => 13, breaks: 'A long field with thousands of corners flat on its two long sides. Every upright hedge is equally good there, and none of the sides turns at all.', catches: ['walk-from-each-corner'] },
    { name: 'Largest size, leaning', size: 100000, make: (r, n) => ({ corners: turned(r, roundField(Math.max(3, n), 2500000).map(([x, y]) => [x + 3 * y, y])) }), breaks: 'A long field that lies askew. No hedge straight up or straight across is near the best one.', catches: ['walk-from-each-corner', 'Only cuts straight across or straight up'] },
    { name: 'Largest size, half of a round field', size: 100000, make: (r, n) => ({ corners: turned(r, roundField(Math.max(6, 2 * n), 10000000).slice(0, Math.max(3, n))) }), breaks: 'One side that is longer than all others together. While one end crawls along it, the other one passes thousands of corners.', catches: ['walk-from-each-corner'] },
  ],
  random(r, n) {
    if (n) return { corners: turned(r, roundField(Math.max(3, Math.min(100000, n)), 10000000)) }
    const wide = r.pick([5, 12, 40]), high = r.pick([5, 12])
    for (;;) {
      const out = hull(range(0, r.int(3, 7)).map(() => [r.int(0, wide), r.int(0, high)]))
      if (out.length < 3) continue
      if (out.length < 7 && r.chance(0.3)) { const k = r.int(0, out.length - 1), a = out[k], b = out[(k + 1) % out.length], x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; if (Number.isInteger(x) && Number.isInteger(y)) out.splice(k + 1, 0, [x, y]) }
      return { corners: turned(r, out) }
    }
  },
  worst: (n) => ({ corners: roundField(Math.max(3, n), 10000000) }),
  approaches: [{ code: { js: `
function shortestHedge(corners) {
  const n = corners.length;
  let twice = 0;
  for (let i = 0; i < n; i++) {
    const [a, b] = corners[i], [c, d] = corners[(i + 1) % n];
    twice += a * d - b * c;                              //@ area
  }
  if (twice < 0) corners = [...corners].reverse();       // go against the clock
  twice = Math.abs(twice);
  const side = [], end = [];                             // the cut from each corner
  let j = 0, area = 0;                                   // twice the area of corners i to j
  for (let i = 0; i < n; i++) {
    const [x, y] = corners[i], [e, f] = corners[(i + 1) % n];
    for (; ; j++) {
      const [a, b] = corners[j % n], [c, d] = corners[(j + 1) % n];
      const more = (a - x) * (d - y) - (b - y) * (c - x);
      if (2 * (area + more) >= twice) {
        const k = (twice / 2 - area) / more;             //@ end
        side.push(j);                                    //@ end
        end.push([a + (c - a) * k, b + (d - b) * k]);    //@ end
        area -= (e - x) * (b - y) - (f - y) * (a - x);   // corner i drops out
        break;
      }
      area += more;
    }
  }
  const way = corners.map(([a, b], i) => {               // directions of the sides
    const [c, d] = corners[(i + 1) % n], size = Math.hypot(c - a, d - b);
    return [(c - a) / size, (d - b) / size];
  });

  let best = Infinity;                                   // the square of the length
  for (let i = 0; i <= side[0]; i++) {
    let p = corners[i], q = end[i];
    const [ux, uy] = way[i];
    for (let j = side[i]; j <= side[i + 1]; j++) {       // from the cut p, q to the cut r, s
      const inside = j < side[i + 1];
      const r = inside ? end[(j + 1) % n] : corners[(i + 1) % n];
      const s = inside ? corners[(j + 1) % n] : end[i + 1];
      const [vx, vy] = way[j % n];
      const dx = q[0] - p[0], dy = q[1] - p[1], ex = s[0] - r[0], ey = s[1] - r[1];    //@ lean
      if (dx * (ux - vx) + dy * (uy - vy) > 0 && ex * (ux - vx) + ey * (uy - vy) < 0) { //@ lean
        const high = ux * dy - uy * dx, deep = dx * vy - dy * vx;                      //@ even
        best = Math.min(best, (2 * high * deep) / (1 - ux * vx - uy * vy));            //@ even
      } else {
        best = Math.min(best, dx * dx + dy * dy, ex * ex + ey * ey);                   //@ ends
      }
      p = r;
      q = s;
    }
  }
  return Math.sqrt(best);                                //@ done
}
` } }],
}
