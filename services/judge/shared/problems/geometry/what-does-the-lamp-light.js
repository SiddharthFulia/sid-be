// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = ([x, y]) => `(${x}, ${y})`.replaceAll('-', '−')
function meet([a, b, c, d], [e, f, g, h]) {
  const A = [a, b], B = [c, d], C = [e, f], D = [g, h], turn = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])), on = (p, q, r) => [0, 1].every((k) => Math.min(p[k], q[k]) <= r[k] && r[k] <= Math.max(p[k], q[k]))
  const x = turn(A, B, C), y = turn(A, B, D), z = turn(C, D, A), t = turn(C, D, B)
  if (!x && !y) { const k = a === c ? 1 : 0, low = Math.max(Math.min(A[k], B[k]), Math.min(C[k], D[k])), high = Math.min(Math.max(A[k], B[k]), Math.max(C[k], D[k])); return low < high ? 2 : low === high ? 1 : 0 }
  if (x * y < 0 && z * t < 0) return 2
  return (!x && on(A, B, C)) || (!y && on(A, B, D)) || (!z && on(C, D, A)) || (!t && on(C, D, B)) ? 1 : 0
}
const through = (lamp, [a, b, c, d]) => (a - lamp[0]) * (d - lamp[1]) === (b - lamp[1]) * (c - lamp[0])
function stack(n, vary) {
  const deep = Math.ceil(n / 4), step = Math.floor(99000 / deep)
  return { lamp: [0, 0], walls: range(0, n).map((i) => { const k = 1 + (i >> 2), h = k * step, wide = h * (0.2 + (0.7 * k) / deep), a = -Math.floor(wide * (1 - vary(2 * i))), b = Math.floor(wide * (1 - vary(2 * i + 1))); return [[a, h, b, h], [-h, a, -h, b], [a, -h, b, -h], [h, a, h, b]][i % 4] }) }
}
function rings(r, n) {
  const each = Math.min(200, n), many = Math.ceil(n / each), centre = (r.int(0, 628) / 100), out = []
  for (let j = 0; j < many; j++) {
    const far = 99000 * 0.97 ** (many - 1 - j), gap = Math.PI * (0.95 - (0.9 * j) / many), at = (k) => { const a = centre + gap + (k * 2 * (Math.PI - gap)) / each; return [Math.round(far * Math.cos(a)) + 0, Math.round(far * Math.sin(a)) + 0] } // + 0 makes 0 of -0
    for (let k = 0; k < each; k++) out.push([...at(k), ...at(k + 1)])
  }
  return { lamp: [0, 0], walls: r.shuffle(out.filter((w) => !through([0, 0], w))).slice(0, n) }
}
function small(r, n) {
  const wide = Math.ceil(Math.sqrt(3 * n)), cell = Math.floor(200000 / wide), lamp = [r.int(-500, 500), r.int(-500, 500)], walls = []
  for (const c of r.shuffle(range(0, wide * wide))) {
    const x = (c % wide) * cell - 100000, y = Math.floor(c / wide) * cell - 100000, w = [x + r.int(1, cell - 1), y + r.int(1, cell - 1), x + r.int(1, cell - 1), y + r.int(1, cell - 1)]
    if (!through(lamp, w)) walls.push(w)
    if (walls.length === n) break
  }
  return { lamp, walls }
}
const mixed = (walls) => walls.map((_, i) => walls[(i * 7919) % walls.length])
export default {
  level: 'very hard',
  sections: ['search-trees', 'offline-methods'],
  call: {
    name: 'litWalls',
    takes: {
      lamp: { type: 'int[]', label: 'Place of the lamp', min: -100000, max: 100000, least: 2, upTo: 2, most: 2 },
      walls: { type: 'int[][]', label: 'Ends of each wall', min: -100000, max: 100000, least: 1, upTo: 40000, wide: 4, most: 7 },
    },
    gives: 'bool[]',
    valid({ lamp, walls }) {
      if (walls.some((w) => w.length !== 4)) return 'Every wall needs exactly four numbers.'
      if (walls.some((w) => w[0] === w[2] && w[1] === w[3])) return 'The two ends of a wall have to be different.'
      if (walls.some((w) => through(lamp, w))) return 'No wall may point straight at the lamp or go through it.'
      if (walls.length <= 300 && walls.some((w, i) => range(0, i).some((j) => meet(w, walls[j]) === 2))) return 'Walls may touch in one point, but not cross or lie on each other.'
    },
  },
  examples: [
    { in: { lamp: [6, 6], walls: [[1, 8, 8, 7], [8, 7, 4, 0], [1, 8, 6, 9], [6, 9, 10, 5], [0, 5, 2, 6]] }, out: [true, true, false, false, true], why: 'The walls 0 and 1 meet at (8, 7) and hide everything behind them. Together they hide wall 3, and wall 0 alone hides wall 2. On the left there is nothing between the lamp and wall 4.' },
    { in: { lamp: [6, 6], walls: [[2, 1, 1, 6], [11, 5, 8, 1], [6, 0, 10, 2], [8, 1, 0, 0], [8, 1, 3, 6]] }, out: [false, true, false, false, true], why: 'Three walls end at (8, 1), and this place lies on wall 2. Light reaches wall 2 only there, in a single point, so it is dark.' },
  ],
  hidden: [
    { name: 'A single wall on the left', in: { lamp: [4, 1], walls: [[1, 5, 1, -2]] }, breaks: 'A wall over the direction in which the turn begins. Its first end has a larger number than its last one.', catches: ['Forgets the walls across the starting direction'] },
    { name: 'Seen through a gap', in: { lamp: [0, 0], walls: [[-9, 8, 9, 8], [-7, 3, -1, 3], [1, 3, 8, 3]] }, breaks: 'Looking only at the ends of a wall. Both ends of the wall at the back are hidden, but its middle is not.', catches: ['Only looks at the two ends of a wall'] },
    { name: 'A pole before the middle', in: { lamp: [5, 0], walls: [[0, 7, 10, 7], [4, 2, 6, 2], [-4, 1, -4, -2]] }, breaks: 'Looking only at the middle of a wall. Here the middle is hidden, and there is light on both sides of it.', catches: ['Only looks at the middle of a wall'] },
    { name: 'Two walls side by side', in: { lamp: [0, -4], walls: [[-3, 2, 3, 2], [-5, 0, 0, -1], [0, -1, 6, 1]] }, breaks: 'Asking for each wall whether another one hides it. Here two walls do it together, and neither could do it alone.', catches: ['Expects one wall to hide another alone', 'Counts light that arrives in a single point'] },
    { name: 'A long wall that begins nearby', in: { lamp: [0, 0], walls: [[2, -1, 30, 9], [7, 6, 8, 3], [6, -1, 5, 0]] }, breaks: 'Comparing walls by the distance of their middles. The middle of the long wall is far away, but it passes close to the lamp.', catches: ['Compares the distance to the middle of the walls'] },
    { name: 'Like the blades of a mill', in: { lamp: [0, 0], walls: [[3, -5, 3, 2], [-2, 3, 6, 3], [9, 2, 7, 7], [-3, 5, -4, -3], [2, -3, -7, -4]] }, breaks: 'Sorting all walls once from near to far. Four of them stand each partly before the next one, all the way around, so there is no such order.', catches: ['Expects one wall to hide another alone'] },
    { name: 'A wall against the middle of another', in: { lamp: [5, 5], walls: [[4, 8, 6, 7], [7, 9, 12, 1], [7, 3, 7, 10], [12, 1, 10, 8], [6, 7, 3, 9], [10, 7, 11, 4], [6, 7, 7, 6]] }, breaks: 'Ends that lie on another wall. There a cross product is 0, and the other end has to decide.' },
    { name: 'Lines that run between two ends', in: { lamp: [4, 7], walls: [[3, 4, 1, 7], [12, 9, 5, 0], [5, 0, 13, 9], [2, 0, 6, 0], [5, 0, 0, 10], [9, 4, 13, 0], [2, 0, 3, 4]] }, breaks: 'Comparing with the line of one wall only. If that line runs between the two ends of the other wall, it says nothing, and the line of the other wall has to decide.' },
    { name: 'From one corner to the other', in: { lamp: [-100000, -100000], walls: [[99999, 100000, 100000, 99999], [99999, 99998, 99998, 99999], [100000, 100000, 99999, 100000]] }, breaks: 'Directions that differ by less than a billionth of a degree. Whoever takes them for the same one finds no slice at all.' },
    { name: 'Across the whole cellar', in: { lamp: [100000, -100000], walls: [[-100000, -98000, 97000, 100000], [-100000, 20000, -30000, 100000], [99000, -40000, 20000, -99000], [-100000, 100000, -99000, 100000]] }, breaks: 'Products beyond 32 bits. Seen from the lamp, the walls are up to 200,000 away in both directions.', catches: ['Multiplies in 32 bits'] },
    { name: 'A slit as narrow as it gets', in: { lamp: [-100000, -100000], walls: [[99997, 99999, 99999, 99998], [0, -1, -1, 0]] }, breaks: 'Angles with a tolerance. The far wall sticks out beside the near one by only 0.000000000025 of the unit for angles.', catches: ['Only looks at the middle of a wall'] },
    { name: 'Sixty small walls', size: 60, make: (r, n) => small(r, n), breaks: 'Every answer that is only right when walls hide each other completely.', catches: ['Only looks at the middle of a wall', 'Forgets the walls across the starting direction'] },
    { name: 'Thirty thousand, one behind the other', size: 30000, make: (r, n) => { const { lamp, walls } = stack(n, () => r.int(0, 1000) / 10000); return { lamp, walls: r.shuffle(walls) } }, breaks: 'Looking at all walls in each part. In each of four directions 7,500 walls stand one behind the other.', catches: ['every-part-every-wall'] },
    { name: 'Largest size, rings with a gap', size: 40000, make: (r, n) => rings(r, n), breaks: 'Very many directions close to each other, and walls of which only a little gets light.', catches: ['every-part-every-wall: js, python', 'Multiplies in 32 bits'], near: ['every-part-every-wall: java, cpp'] },
    { name: 'Largest size, small walls everywhere', size: 40000, make: (r, n) => small(r, n), breaks: 'Comparing each wall with each other one. Most of these walls are dark, but only many together hide them.', catches: ['every-part-every-wall: js, python', 'Multiplies in 32 bits'], near: ['every-part-every-wall: java, cpp'] },
  ],
  random(r, n) {
    if (n) return small(r, n)
    const lamp = [r.int(3, 9), r.int(2, 7)], walls = [], spots = [], most = r.int(1, 6)
    for (let t = 0; t < 40 && walls.length < most; t++) {
      const from = spots.length && r.chance(0.4) ? r.pick(spots) : [r.int(0, 12), r.int(0, 9)], to = [r.int(0, 12), r.int(0, 9)], w = [...from, ...to]
      if ((from[0] === to[0] && from[1] === to[1]) || through(lamp, w) || walls.some((v) => meet(v, w) === 2)) continue
      walls.push(w); spots.push(from, to)
    }
    return { lamp, walls: walls.length ? walls : [[lamp[0] - 1, lamp[1] + 1, lamp[0] + 1, lamp[1] + 1]] }
  },
  worst: (n) => { const { lamp, walls } = stack(n, (i) => ((i * 104729) % 1009) / 10090); return { lamp, walls: mixed(walls) } },
  approaches: [{ code: { js: `
function around(lamp, walls) {           // the walls as seen from the lamp
  const ends = [], order = [], place = [];
  walls.forEach(([x, y, u, v], w) => {
    let p = [x - lamp[0], y - lamp[1]], q = [u - lamp[0], v - lamp[1]];
    if (p[0] * q[1] < p[1] * q[0]) [p, q] = [q, p];          // turning left, p comes first
    ends.push([p, q]);
    order.push([Math.atan2(p[1], p[0]), 2 * w], [Math.atan2(q[1], q[0]), 2 * w + 1]);
  });
  order.sort((a, b) => a[0] - b[0]);                         //@ order
  let count = 0, last = -9;
  for (const [angle, e] of order) {
    if (angle - last > 1e-12) {          // a new direction
      count++;
      last = angle;
    }
    place[e] = count - 1;                // the number of the direction of this end
  }
  return { ends, place, count };
}
// Below 0 if the place [a, b] is behind the line of this wall
const side = ([[x, y], [u, v]], [a, b]) => (u - x) * (b - y) - (v - y) * (a - x);

function nearer(a, b) {                  // for two walls that lie in the same slice
  return (side(a, b[0]) <= 0 && side(a, b[1]) <= 0)
    || (side(b, a[0]) >= 0 && side(b, a[1]) >= 0);
}
function litWalls(lamp, walls) {
  const { ends, place, count } = around(lamp, walls);
  let size = 1;
  while (size < count) size *= 2;
  const best = Array(2 * size).fill(-1); // best[1]: the top, from best[size] on: the slices

  function keep(k, w) {
    if (best[k] < 0 || nearer(ends[w], ends[best[k]])) best[k] = w;
  }

  function put(low, high, w) {           // for all slices from low to high - 1
    low += size;
    high += size;
    for (; low < high; low >>= 1, high >>= 1) {
      if (low & 1) keep(low++, w);                           //@ put
      if (high & 1) keep(--high, w);                         //@ put
    }
  }

  for (let w = 0; w < walls.length; w++) {
    const a = place[2 * w], b = place[2 * w + 1];
    if (a < b) {
      put(a, b, w);
    } else {
      put(a, count, w);
      put(0, b, w);
    }
  }
  for (let k = 2; k < 2 * size; k++) {
    if (best[k >> 1] >= 0) keep(k, best[k >> 1]);            //@ down
  }
  const lit = Array(walls.length).fill(false);
  for (let k = size; k < 2 * size; k++) {
    if (best[k] >= 0) lit[best[k]] = true;                   //@ lit
  }
  return lit;                                                //@ done
}
` } }],
}
