// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = ([x, y]) => `(${x}, ${y})`.replaceAll('-', '−')
const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
function lower(shape) {
  const side = []
  for (const p of [...shape].sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
    if (side.length && side[side.length - 1][0] === p[0]) continue
    while (side.length > 1 && turn(side[side.length - 2], side[side.length - 1], p) <= 0) side.pop()
    side.push(p)
  }
  return side
}
function joined(a, b) {
  const rim = [[a[0][0] + b[0][0], a[0][1] + b[0][1]]], from = [null]
  for (let i = 0, j = 0; i + 1 < a.length || j + 1 < b.length;) {
    const first = j + 1 === b.length || (i + 1 < a.length && (a[i + 1][0] - a[i][0]) * (b[j + 1][1] - b[j][1]) > (a[i + 1][1] - a[i][1]) * (b[j + 1][0] - b[j][0]))
    if (first) i++; else j++
    rim.push([a[i][0] + b[j][0], a[i][1] + b[j][1]]); from.push(first ? [0, i] : [1, j])
  }
  return { rim, from }
}
const plus = (v) => v + 0
const flipped = (shape, s) => shape.map(([x, y]) => [plus(x), plus(s * y)])
const mirrored = (shape) => shape.map(([x, y]) => [plus(-x), plus(-y)])
const rimOf = (first, second, s) => { const got = joined(lower(flipped(first, s)), lower(flipped(mirrored(second), s))); return { rim: flipped(got.rim, s), from: got.from } }
function roundShape(n, far) {
  const s = Math.ceil(Math.sqrt(n / 1.8)) + 2, steps = [], common = (a, b) => { while (b) [a, b] = [b, a % b]; return Math.abs(a) }
  for (let x = -s; x <= s; x++) for (let y = 0; y <= s; y++) if ((y > 0 || x > 0) && common(x, y) === 1) steps.push([x, y])
  const half = steps.sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2 || a[0] - b[0]).slice(0, Math.ceil(n / 2)), all = [...half, ...half.map(([x, y]) => [-x, -y])].sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]))
  let x = 0, y = 0
  const way = all.map(([u, v]) => [(x += u), (y += v)]), low = [0, 1].map((k) => way.reduce((m, p) => Math.min(m, p[k]), 1e9)), high = [0, 1].map((k) => way.reduce((m, p) => Math.max(m, p[k]), -1e9))
  const grow = Math.max(1, Math.floor((2 * far) / Math.max(high[0] - low[0], high[1] - low[1])))
  return way.map((p) => p.map((v, k) => (v - low[k]) * grow - Math.floor(((high[k] - low[k]) * grow) / 2))).slice(0, Math.max(3, n))
}
function hull(points) {
  const up = lower(flipped(points, -1)).map(([x, y]) => [x, plus(-y)]).reverse(), down = lower(points), same = (a, b) => a[0] === b[0] && a[1] === b[1]
  return [...down, ...up].filter((p, i, all) => !same(p, all[(i + 1) % all.length]))
}
const turned = (r, shape) => { const k = r.int(0, shape.length - 1), out = [...shape.slice(k), ...shape.slice(0, k)]; return r.chance(0.5) ? out.reverse() : out }
export default {
  level: 'very hard',
  sections: ['two-pointers', 'binary-search'],
  call: {
    name: 'patchesMeet',
    takes: {
      first: { type: 'int[][]', label: 'Corners of the first patch', min: -10000000, max: 10000000, least: 3, upTo: 50000, wide: 2, most: 5 },
      second: { type: 'int[][]', label: 'Corners of the second patch', min: -10000000, max: 10000000, least: 3, upTo: 50000, wide: 2, most: 5 },
      shifts: { type: 'int[][]', label: 'Shifts of the second foil', min: -20000000, max: 20000000, least: 1, upTo: 50000, wide: 2, most: 5 },
    },
    gives: 'bool[]',
    valid({ first, second, shifts }) {
      if ([first, second, shifts].some((list) => list.some((p) => p.length !== 2))) return 'Every corner and every shift needs exactly two numbers.'
      for (const shape of [first, second]) {
        const n = shape.length, at = (i) => shape[i % n]
        let left = false, right = false, swings = 0, last = 0, start = 0
        for (let i = 0; i < n; i++) {
          const [a, b, c] = [at(i), at(i + 1), at(i + 2)], t = turn(a, b, c), way = Math.sign(b[0] - a[0])
          if (t > 0) left = true; else if (t < 0) right = true
          else if ((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) <= 0) return 'The corners of a patch have to be different and go once around it.'
          if (way) { if (last && way !== last) swings++; last = way; start ||= way }
        }
        if (left && right) return 'A patch must not have a dent.'
        if (!left && !right) return 'The corners of a patch must not all lie on one line.'
        if (swings + (last !== start) > 2) return 'The corners of a patch must go around it only once.'
      }
    },
  },
  examples: [
    { in: { first: [[-3, -2], [1, -3], [3, 0], [-1, 2]], second: [[6, 1], [3, -1], [4, 4]], shifts: [[0, 0], [0, 1], [-1, -5], [-5, 0]] }, out: [false, true, false, true], why: 'Unmoved they are apart. One step up, the corners at (3, 0) touch. With [-1, -5] the second patch slides past below, and with [-5, 0] they overlap.' },
    { in: { first: [[0, 3], [10, 3], [10, 5], [0, 5]], second: [[4, 0], [6, 0], [6, 8], [4, 8]], shifts: [[0, 0], [6, 0], [7, 0]] }, out: [true, true, false], why: 'Two strips that lie across each other share their middle, though no corner of one is inside the other. After 6 steps they touch with a side, after 7 they are apart.' },
  ],
  hidden: [
    { name: 'Two triangles with a gap', in: { first: [[0, 0], [6, 1], [1, 5]], second: [[7, 7], [7, 3], [3, 7]], shifts: [[0, 0], [-1, -1], [-2, -2], [1, 0]] }, breaks: 'Looking only at the frames around both patches. These overlap from the beginning, and the patches meet only after the second step.', catches: ['Compares only the frames'] },
    { name: 'Side on side, corner on corner', in: { first: [[0, 0], [4, 0], [4, 4], [0, 4]], second: [[10, 0], [13, 0], [13, 3], [10, 3]], shifts: [[-6, 0], [-5, 0], [-6, 4], [-6, 5], [-13, -3], [-14, -3], [-10, 0]] }, breaks: 'Leaving out patches that only touch, with a whole side or with one corner.', catches: ['Leaves out touching'] },
    { name: 'One patch given the other way round', in: { first: [[2, 6], [7, 4], [6, 0], [1, 1]], second: [[11, 1], [14, 2], [12, 5]], shifts: [[0, 0], [-6, 0], [-9, 3], [-20, 0]] }, breaks: 'Expecting the corners against the clock. Here the first patch is given with the clock.', catches: ['Expects both against the clock'] },
    { name: 'One pointed end, seen from both sides', in: { first: [[0, 2], [9, 0], [9, 4]], second: [[20, 2], [29, 0], [29, 4]], shifts: [[-20, 0], [-28, 0], [-11, 0], [-30, 0], [-29, 3], [-10, 0]] }, breaks: 'Adding the two patches instead of taking differences. The second one has to be turned over first, and this triangle is not the same afterwards.', catches: ['Forgets to turn the second patch over', 'Moves the wrong way'] },
    { name: 'A small one inside a large one', in: { first: [[-9, -9], [12, -8], [10, 11], [-8, 9]], second: [[0, 0], [1, 0], [0, 1]], shifts: [[0, 0], [2, 3], [-8, 0], [30, 2]] }, breaks: 'Looking for sides that cross. Here the small patch lies in the middle, and no side meets another one.' },
    { name: 'Strips across each other', in: { first: [[-10, 0], [10, 0], [10, 1], [-10, 1]], second: [[0, -7], [1, -7], [1, 7], [0, 7]], shifts: [[0, 0], [5, 3], [-11, -6], [11, 0], [0, 9]] }, breaks: 'Looking for a corner of one patch inside the other. Two strips can cross with all corners outside.', catches: ['Looks only for corners inside'] },
    { name: 'Same directions, and flat corners', in: { first: [[0, 0], [2, 0], [4, 0], [6, 2], [6, 6], [3, 6], [0, 6], [0, 3]], second: [[9, 9], [13, 9], [13, 11], [13, 13], [11, 13], [9, 11]], shifts: [[-3, -3], [-13, -13], [-13, -14], [-4, -12], [-3, -11], [-3, -12]] }, breaks: 'Sides that point in the same direction in both patches, and corners that lie flat on a side. The order of the pieces must not get mixed up there.' },
    { name: 'One shift, both given with the clock', in: { first: [[0, 50000], [40000, 70000], [80000, 20000], [30000, 0]], second: [[210000, 10000], [190000, 0], [180000, 40000]], shifts: [[-150000, 10000]] }, breaks: 'Once more a fixed direction, and products beyond 32 bits. The patches clearly overlap after this one shift.', catches: ['Expects both against the clock', 'Products in 32 bits'] },
    { name: 'Just beyond 32 bits', in: { first: [[32000, 17000], [69000, 62000], [23000, 40000]], second: [[65000, 71000], [67000, 67000], [73000, 17000]], shifts: [[0, 0], [-60000, 20000], [30000, -50000], [-130000, 0]] }, breaks: 'Products that only just do not fit into 32 bits. Then left becomes right, and patches far apart seem to meet.', catches: ['Products in 32 bits'] },
    { name: 'The ends of the table', in: { first: [[-10000000, -10000000], [10000000, -9999999], [9999999, 10000000]], second: [[10000000, 10000000], [-10000000, 9999999], [-9999999, -10000000]], shifts: [[0, 0], [20000000, 20000000], [-20000000, 20000000], [19999999, -19999999], [1, 9000000]] }, breaks: 'Products in 32 bits. Here they go up to 800 trillion.', catches: ['Products in 32 bits'] },
    { name: 'Forty shifts, two rounded patches', size: 40, make: (r, n) => { const cloud = (x, y) => turned(r, hull(range(0, 30).map(() => { const w = r.int(0, 62831) / 10000; return [x + Math.round(90000 * Math.cos(w)), y + Math.round(50000 * Math.sin(w) + 30000 * Math.cos(w))] }))); return { first: cloud(0, 0), second: cloud(70000, -40000), shifts: r.list(n, () => [r.int(-260000, 130000), r.int(-120000, 200000)]) } }, breaks: 'Beginning with any corner when the sides of both patches are laid behind each other. They have to begin at the same end.', catches: ['Begins at the first corner of the list'] },
    { name: 'Largest size, all of them overlap', size: 50000, make: (r, n) => ({ first: roundShape(Math.max(3, n), 9000000), second: turned(r, roundShape(Math.max(3, n), 4000000)), shifts: r.list(n, () => [r.int(-2000000, 2000000), r.int(-2000000, 2000000)]) }), breaks: 'A walk around both patches for every shift. None of these ends early, as all shifts are good.', catches: ['a-side-between-them', 'every-side-of-the-new-shape'] },
    { name: 'Largest size, touching or just not', size: 50000, make: (r, n) => { const first = roundShape(Math.max(3, n), 8000000), second = turned(r, roundShape(Math.max(3, n), 7000000)), rims = [1, -1].map((s) => [s, rimOf(first, second, s).rim]); return { first, second, shifts: r.list(n, () => { const [s, rim] = r.pick(rims), [x, y] = r.pick(rim); return [x, y - (r.chance(0.5) ? s : 0)] }) } }, breaks: 'Any rounding, and leaving out the rim. Every shift lies exactly on the rim or one step beside it.', catches: ['Leaves out touching', 'a-side-between-them', 'every-side-of-the-new-shape'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Comparing each side with each corner. For a single shift that is already 10 billion steps.', catches: ['a-side-between-them', 'every-side-of-the-new-shape'] },
  ],
  random(r, n) {
    if (n) return { first: roundShape(Math.max(3, Math.min(50000, n)), 10000000), second: roundShape(Math.max(3, Math.min(50000, n)), 5000000), shifts: r.list(n, () => [r.int(-16000000, 16000000), r.int(-16000000, 16000000)]) }
    const shape = () => {
      for (;;) {
        const out = hull(range(0, r.int(3, 5)).map(() => [r.int(0, 7), r.int(0, 7)]))
        if (out.length < 3) continue
        if (out.length < 5 && r.chance(0.3)) { const k = r.int(0, out.length - 1), a = out[k], b = out[(k + 1) % out.length], x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; if (Number.isInteger(x) && Number.isInteger(y)) out.splice(k + 1, 0, [x, y]) }
        return turned(r, out)
      }
    }
    return { first: shape(), second: shape(), shifts: r.list(r.int(1, 5), () => [r.int(-8, 8), r.int(-8, 8)]) }
  },
  worst: (n) => ({ first: roundShape(Math.max(3, n), 9000000), second: roundShape(Math.max(3, n), 4000000), shifts: range(0, n).map((i) => [(i * 7919) % 2000000, (i * 104729) % 2000000]) }),
  approaches: [{ code: { js: `
function lowerSide(shape) {              // from left to right
  const side = [];
  shape.sort((p, q) => p[0] - q[0] || p[1] - q[1]);          //@ side
  for (const [x, y] of shape) {
    if (side.length && side.at(-1)[0] === x) continue;
    while (side.length > 1) {
      const [a, b] = side.at(-2), [c, d] = side.at(-1);
      if ((c - a) * (y - b) > (d - b) * (x - a)) break;
      side.pop();
    }
    side.push([x, y]);
  }
  return side;
}

function join(a, b) {                    // the pieces of both, the steepest way down first
  let i = 0, j = 0;
  const rim = [[a[0][0] + b[0][0], a[0][1] + b[0][1]]];      //@ start
  while (i + 1 < a.length || j + 1 < b.length) {
    const [p, q] = a.slice(i, i + 2), [r, s] = b.slice(j, j + 2);
    if (!q) j++;
    else if (!s) i++;
    else if ((q[0] - p[0]) * (s[1] - r[1]) > (q[1] - p[1]) * (s[0] - r[0])) i++;
    else j++;
    rim.push([a[i][0] + b[j][0], a[i][1] + b[j][1]]);        //@ piece
  }
  return rim;
}

function above(rim, x, y) {              // above or on the rim
  if (x < rim[0][0] || x > rim.at(-1)[0]) return false;      //@ beside
  let k = 1, high = rim.length - 1;      // the first corner that is not left of x
  while (k < high) {
    const mid = (k + high) >> 1;                             //@ halve
    if (rim[mid][0] < x) k = mid + 1;                        //@ halve
    else high = mid;                                         //@ halve
  }
  const [a, b] = rim[k - 1], [c, d] = rim[k];
  return (c - a) * (y - b) >= (d - b) * (x - a);             //@ halve
}

function patchesMeet(first, second, shifts) {
  const [low, high] = [1, -1].map((s) => {                   // as it lies, and upside down
    const a = lowerSide(first.map(([x, y]) => [x, s * y]));  //@ side
    const b = lowerSide(second.map(([x, y]) => [-x, -s * y]));                     //@ side
    return join(a, b);
  });
  return shifts.map(([x, y]) => above(low, x, y) && above(high, x, -y));           //@ look done
}
` } }],
}
