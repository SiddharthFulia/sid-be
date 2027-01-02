// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = ([x, y]) => `(${x}, ${y})`.replaceAll('-', '−')
const cross = (a, b) => a[0] * b[1] - a[1] * b[0]
const less = (a, b) => [a[0] - b[0], a[1] - b[1]]
function left(field, r) {
  let rest = field
  for (let i = 0; i < field.length && rest.length; i++) {
    const [x, y] = field[i], [u, v] = field[(i + 1) % field.length], size = Math.hypot(u - x, v - y), dx = (u - x) / size, dy = (v - y) / size, cut = []
    rest.forEach((p, k) => {
      const q = rest[(k + rest.length - 1) % rest.length], a = dx * (q[1] - y) - dy * (q[0] - x) - r, b = dx * (p[1] - y) - dy * (p[0] - x) - r
      if (a < 0 !== b < 0) cut.push([q[0] + ((p[0] - q[0]) * a) / (a - b), q[1] + ((p[1] - q[1]) * a) / (a - b)])
      if (b >= 0) cut.push(p)
    })
    rest = cut
  }
  return rest
}
function roundField(n, far, tall = far) {
  const s = Math.ceil(Math.sqrt(n / 1.8)) + 2, steps = [], common = (a, b) => { while (b) [a, b] = [b, a % b]; return Math.abs(a) }
  for (let x = -s; x <= s; x++) for (let y = 0; y <= s; y++) if ((y > 0 || x > 0) && common(x, y) === 1) steps.push([x, y])
  const half = steps.sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2 || a[0] - b[0]).slice(0, Math.ceil(n / 2)), all = [...half, ...half.map(([x, y]) => [-x, -y])].sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]))
  let x = 0, y = 0
  const way = all.map(([u, v]) => [(x += u), (y += v)]), low = [0, 1].map((k) => way.reduce((m, p) => Math.min(m, p[k]), 1e9)), high = [0, 1].map((k) => way.reduce((m, p) => Math.max(m, p[k]), -1e9)), grow = [far, tall].map((f, k) => Math.max(1, Math.floor((2 * f) / (high[k] - low[k]))))
  return way.map((p) => p.map((v, k) => (v - low[k]) * grow[k] - Math.floor(((high[k] - low[k]) * grow[k]) / 2))).slice(0, Math.max(3, n))
}
function hull(points) {
  const order = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (list) => { const o = []; for (const p of list) { while (o.length > 1 && cross(less(o.at(-1), o.at(-2)), less(p, o.at(-2))) <= 0) o.pop(); o.push(p) } return o.slice(0, -1) }
  return [...half(order), ...half(order.reverse())]
}
const turned = (r, field) => { const k = r.int(0, field.length - 1), out = [...field.slice(k), ...field.slice(0, k)]; return r.chance(0.5) ? out.reverse() : out }
export default {
  level: 'very hard',
  sections: ['binary-search'],
  call: {
    name: 'widestTent',
    takes: { corners: { type: 'int[][]', label: 'Corners of the field', min: -1000000, max: 1000000, least: 3, upTo: 10000, wide: 2, most: 7 } },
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
    { in: { corners: [[0, 1], [7, 0], [13, 3], [12, 9], [3, 10]] }, out: 4.710108147, why: 'The circle touches three sides: the left one, the top one and the one at the bottom right. Its centre is about (6.3, 4.9), and from there it is 4.71 to each of them.' },
    { in: { corners: [[0, 0], [5, 12], [14, 0]] }, out: 4, why: 'In a triangle the largest circle touches all three sides. Here its centre is (6, 4). The corners are given with the clock.' },
    { in: { corners: [[-2, 3], [-2, -3], [4, -3], [11, -3], [11, 3]] }, out: 3, why: 'In a long field the two long sides decide, and the circle can be pushed to and fro. The corner (4, -3) lies flat on a side.' },
  ],
  hidden: [
    { name: 'With the clock, one right angle', in: { corners: [[0, 0], [0, 3], [4, 0]] }, breaks: 'Expecting the corners against the clock. Here they go with it, and then every side would be pushed outwards. The radius is exactly 1.', catches: ['Expects the corners against the clock', 'Stops halving too early'] },
    { name: 'A small corner cut off', in: { corners: [[0, 0], [10, 0], [10, 9], [9, 10], [0, 10]] }, breaks: 'Stopping when the first side is gone. The short side vanishes at 1.7, but the field lasts until 5.', catches: ['Stops when the first side vanishes'] },
    { name: 'A roof with a tip', in: { corners: [[0, 0], [12, 0], [12, 1], [6, 9], [0, 1]] }, breaks: 'Half of the narrowest width. The field is 9 high at every place where it is measured, but the tip has no room for a circle.', catches: ['Takes half of the narrowest width'] },
    { name: 'Flat corners on two sides', in: { corners: [[0, 0], [1, 0], [2, 0], [14, 0], [14, 4], [0, 4], [0, 2]] }, breaks: 'Sides that follow each other in the same direction. They never meet, and who divides by their turn divides by 0.', catches: ['Puts the centre into the middle of the corners'] },
    { name: 'A leaning field', in: { corners: [[4, 7], [0, 0], [20, 5], [24, 12]] }, breaks: 'Twice the area divided by the way around. That is only right if the circle touches every side.', catches: ['Divides twice the area by the way around'] },
    { name: 'A needle two million long', in: { corners: [[-1000000, -1000000], [1000000, 999999], [1000000, 1000000]] }, breaks: 'Two sides with almost the same direction. The radius is only 0.35, and a few roundings decide whether the sides turn at all.', catches: ['Puts the centre into the middle of the corners'] },
    { name: 'Three hundred corners', size: 300, make: (r, n) => ({ corners: turned(r, roundField(Math.max(3, n), 1000)) }), breaks: 'Sides that vanish one after the other, often several at the same moment.' },
    { name: 'Largest size, almost round', size: 10000, make: 'worst', breaks: 'Going through the whole shape for each side. That makes 100 million steps for a single guess.', catches: ['guess-and-cut'] },
    { name: 'Largest size, flat and wide', size: 10000, make: (r, n) => ({ corners: turned(r, roundField(Math.max(3, n), 1000000, 100000)) }), breaks: 'Thousands of sides that lie almost flat. Their directions differ by so little that rounded turns are not exact enough.', catches: ['guess-and-cut', 'Stops when the first side vanishes'] },
    { name: 'Largest size, half of a round field', size: 10000, make: (r, n) => ({ corners: turned(r, roundField(Math.max(6, 2 * n), 1000000).slice(0, Math.max(3, n))) }), breaks: 'One side that is far longer than all others. It has to stay until the end, while thousands of short ones vanish.', catches: ['guess-and-cut', 'Takes half of the narrowest width'] },
  ],
  random(r, n) {
    if (n) return { corners: turned(r, roundField(Math.max(3, Math.min(10000, n)), 1000000)) }
    const high = r.pick([6, 12, 40])
    for (;;) {
      const out = hull(range(0, r.int(3, 7)).map(() => [r.int(0, high), r.int(0, high)]))
      if (out.length < 3) continue
      if (out.length < 7 && r.chance(0.3)) { const k = r.int(0, out.length - 1), a = out[k], b = out[(k + 1) % out.length], x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; if (Number.isInteger(x) && Number.isInteger(y)) out.splice(k + 1, 0, [x, y]) }
      return { corners: turned(r, out) }
    }
  },
  worst: (n) => ({ corners: roundField(Math.max(3, n), 1000000) }),
  approaches: [{ code: { js: `
function tidy(corners) {                 // against the clock, no flat corners
  const n = corners.length;
  const turn = corners.map(([x, y], i) => {
    const [a, b] = corners[(i + n - 1) % n], [c, d] = corners[(i + 1) % n];
    return (x - a) * (d - y) - (y - b) * (c - x);
  });
  const field = corners.filter((_, i) => turn[i] !== 0);
  return turn.reduce((s, t) => s + t, 0) > 0 ? field : field.reverse();
}

class Heap {                             // entries [r, side], the smallest r on top
  list = [];
  push(e) {
    let k = this.list.push(e) - 1;
    for (; k > 0 && this.list[(k - 1) >> 1][0] > e[0]; k = (k - 1) >> 1) {
      this.list[k] = this.list[(k - 1) >> 1];
    }
    this.list[k] = e;
  }
  pop() {
    const list = this.list, top = list[0], e = list.pop();
    if (!list.length) return top;
    let k = 0;
    for (let c = 1; c < list.length; c = 2 * k + 1) {
      if (c + 1 < list.length && list[c + 1][0] < list[c][0]) c++;
      if (list[c][0] >= e[0]) break;
      list[k] = list[c];
      k = c;
    }
    list[k] = e;
    return top;
  }
}

function widestTent(corners) {
  const field = tidy(corners), heap = new Heap();
  let n = field.length;
  const next = field.map((_, i) => field[(i + 1) % n]);
  const way = field.map(([x, y], i) => [next[i][0] - x, next[i][1] - y]);
  const size = way.map(([x, y]) => Math.hypot(x, y));
  const length = [...size];              // with the pieces up to where neighbours meet
  const before = field.map((_, i) => (i + n - 1) % n);
  const after = field.map((_, i) => (i + 1) % n);
  const turn = (i, j) => way[i][0] * way[j][1] - way[i][1] * way[j][0];            // exact
  const bend = (i, j) => {               // the tangent of half the angle from i to j
    const along = way[i][0] * way[j][0] + way[i][1] * way[j][1], both = size[i] * size[j];
    return along > 0 ? turn(i, j) / (both + along) : (both - along) / turn(i, j);
  };
  const moment = (i) => length[i] / (bend(before[i], i) + bend(i, after[i]));      //@ moment
  const when = field.map((_, i) => moment(i));
  when.forEach((r, i) => heap.push([r, i]));
  for (;;) {
    const [r, i] = heap.pop();                               //@ take
    if (when[i] !== r) continue;         // an old entry
    const a = before[i], b = after[i], both = turn(a, b);
    if (n === 3 || both <= 0) return r;                      //@ done
    length[a] += (length[i] * turn(i, b) * size[a]) / (size[i] * both);            //@ lengthen
    length[b] += (length[i] * turn(a, i) * size[b]) / (size[i] * both);            //@ lengthen
    after[a] = b;
    before[b] = a;
    when[i] = -1;
    n--;
    for (const k of [a, b]) {
      when[k] = moment(k);                                   //@ again
      heap.push([when[k], k]);                               //@ again
    }
  }
}
` } }],
}
