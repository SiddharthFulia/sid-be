// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (p) => `(${p.join(', ')})`.replaceAll('-', '−')
const side = (p, q, c) => (q[0] - p[0]) * (c[1] - p[1]) - (q[1] - p[1]) * (c[0] - p[0])
const cornersOf = (pond) => range(0, pond.length >> 1).map((i) => [pond[2 * i], pond[2 * i + 1]])
const apart = (a, b) => (a.length === 1 && b.length === 1) || [[a, b], [b, a]].some(([s, o]) => s.length > 2 && s.some((p, i) => o.every((c) => side(p, s[(i + 1) % s.length], c) < 0)))
function round(n, wide, tall) {
  const s = Math.ceil(Math.sqrt(n / 1.8)) + 2, steps = [], common = (a, b) => { while (b) [a, b] = [b, a % b]; return Math.abs(a) }
  for (let x = -s; x <= s; x++) for (let y = 0; y <= s; y++) if ((y > 0 || x > 0) && common(x, y) === 1) steps.push([x, y])
  const half = steps.sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2 || a[0] - b[0]).slice(0, Math.ceil(n / 2)), all = [...half, ...half.map(([x, y]) => [-x, -y])].sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]))
  let x = 0, y = 0
  const way = all.map(([u, v]) => [(x += u), (y += v)]), low = [0, 1].map((k) => Math.min(...way.map((p) => p[k]))), high = [0, 1].map((k) => Math.max(...way.map((p) => p[k]))), grow = [wide, tall].map((f, k) => Math.max(1, Math.floor((2 * f) / (high[k] - low[k]))))
  return way.map((p) => p.map((v, k) => (v - low[k]) * grow[k] - Math.floor(((high[k] - low[k]) * grow[k]) / 2))).slice(0, n)
}
const moved = (shape, x, y) => shape.flatMap(([a, b]) => [a + x, b + y])
function ring(n, ponds) {
  const k = Math.max(1, Math.min(ponds, Math.floor(n / 4))), size = Math.floor(n / k), wide = Math.floor(Math.min(36000, 180000 / k))
  return { start: [0, 0], goal: [99000, 99000], ponds: range(0, k).map((i) => moved(round(size, wide, wide), Math.round(60000 * Math.cos((2 * Math.PI * i) / k)), Math.round(60000 * Math.sin((2 * Math.PI * i) / k)))) }
}
function hull(points) {
  const order = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (list) => { const o = []; for (const p of list) { while (o.length > 1 && side(o.at(-2), o.at(-1), p) <= 0) o.pop(); o.push(p) } return o.slice(0, -1) }
  return [...half(order), ...half(order.reverse())]
}
export default {
  level: 'very hard',
  sections: ['shortest-paths', 'graph-search'],
  call: {
    name: 'shortestWay',
    takes: {
      start: { type: 'int[]', label: 'Start', min: -100000, max: 100000, least: 2, upTo: 2, most: 2 },
      goal: { type: 'int[]', label: 'Goal', min: -100000, max: 100000, least: 2, upTo: 2, most: 2 },
      ponds: { type: 'int[][]', label: 'Ponds with their corners', min: -100000, max: 100000, least: 0, upTo: 30, most: 3 },
    },
    gives: 'double',
    valid({ start, goal, ponds }) {
      if (ponds.some((p) => p.length < 6 || p.length % 2)) return 'Every pond needs at least three corners, each with x and y.'
      if (ponds.reduce((s, p) => s + p.length / 2, 0) > 3000) return 'The ponds may have 3,000 corners together.'
      const shapes = ponds.map(cornersOf)
      for (const s of shapes) {
        const m = s.length, turn = range(0, m).map((i) => side(s[i], s[(i + 1) % m], s[(i + 2) % m]))
        if (turn.some((t) => t <= 0)) return 'The corners of a pond have to go against the clock, without a dent and without a flat corner.'
        if (range(0, m).filter((i) => { const a = s[(i + 1) % m][0] - s[i][0] || s[(i + 1) % m][1] - s[i][1], b = s[(i + 2) % m][0] - s[(i + 1) % m][0] || s[(i + 2) % m][1] - s[(i + 1) % m][1]; return a > 0 !== b > 0 }).length > 2) return 'The corners of a pond must go around it only once.'
      }
      for (const [i, s] of shapes.entries()) {
        for (const o of shapes.slice(0, i)) if (!apart(s, o)) return 'Two ponds must not touch each other.'
        for (const p of [start, goal]) if (!apart(s, [p])) return 'Start and goal have to lie on dry land, not at the edge of a pond.'
      }
    },
  },
  examples: [
    { in: { start: [0, 5], goal: [15, 2], ponds: [[5, 0, 7, 0, 10, 1, 9, 3], [1, 4, 4, 2, 6, 2, 3, 8]] }, out: 16.264805028, why: 'The way leads below the first pond, over (1, 4), (4, 2) and (6, 2), and then above the second one, over (9, 3). Below both of them it would be 17.32, above both of them 17.66.' },
    { in: { start: [-3, 1], goal: [9, 2], ponds: [[0, 0, 6, 0, 6, 4, 0, 4]] }, out: 12.767828936, why: 'Below the pond: 3.16 to the corner (0, 0), then 6 along the edge, then 3.61 to the goal. Above the pond it is longer.' },
    { in: { start: [0, 0], goal: [13, 0], ponds: [[3, 0, 5, 3, 2, 4], [6, -4, 10, -5, 8, 0]] }, out: 13, why: 'The straight line only touches the two ponds, one at (3, 0) and one at (8, 0). So you can walk straight on.' },
  ],
  hidden: [
    { name: 'No pond at all', in: { start: [-4, 7], goal: [5, -5], ponds: [] }, breaks: 'Expecting at least one pond. Without any, the way is a straight line, 15 long.' },
    { name: 'You are there already', in: { start: [2, 2], goal: [2, 2], ponds: [[4, 0, 8, 0, 6, 5]] }, breaks: 'Start and goal at the same place. The way is 0 long.' },
    { name: 'Along an edge and straight on', in: { start: [0, 2], goal: [14, 2], ponds: [[4, 2, 6, -2, 10, 2], [11, 3, 13, 3, 12, 6]] }, breaks: 'Taking a line along an edge for a line through the water. All corners of the first pond lie on one side of it or exactly on it.' },
    { name: 'A large square in the way', in: { start: [1, -1], goal: [9, 9], ponds: [[0, 0, 10, 0, 10, 8, 0, 8]] }, breaks: 'Lines between two corners of the same pond. The one from (0, 0) to (10, 8) crosses no edge, and still it is all water.', catches: ['Swims from corner to corner of a pond', 'Never walks along an edge'] },
    { name: 'The detour leads into the next pond', in: { start: [1, 8], goal: [13, 4], ponds: [[6, 5, 10, 4, 10, 9], [1, 7, 5, 4, 6, 6]] }, breaks: 'Going round only those ponds that the straight line crosses. The detour below the first one leads into the second one.', catches: ['Looks only at the ponds on the straight line'] },
    { name: 'Once left, once right', in: { start: [0, 5], goal: [18, 5], ponds: [[4, 4, 6, 4, 6, 12, 4, 12], [11, -2, 13, -2, 13, 6, 11, 6]] }, breaks: 'Keeping all ponds on the same hand. Here the first one is passed below and the second one above.', catches: ['Keeps all ponds on the same side'] },
    { name: 'From one end of the map to the other', in: { start: [100000, 100000], goal: [-100000, -100000], ponds: [[-100000, 100000, -100000, 99000, 99000, -100000, 100000, -100000]] }, breaks: 'Products in 32 bits. The pond lies across the whole map, and the way along the border is exactly 400,000 long.' },
    { name: 'By chance, two hundred corners', size: 200, make: 'random', breaks: 'Always going on where the goal is nearest. The nearest corner can lie in front of the longest edge.', catches: ['Always goes on where the goal is nearest', 'Takes the way with the fewest bends'] },
    { name: 'Largest size, a ring of ponds', size: 3000, make: 'worst', breaks: 'Comparing each line between two corners with every corner. That makes more than 10 billion steps.', catches: ['try-every-line'] },
    { name: 'Largest size, by chance', size: 3000, make: 'random', breaks: 'Comparing each line with every corner, although most of them already end in their own pond.', catches: ['try-every-line'] },
    { name: 'Largest size, one pond, almost round', size: 3000, make: (r, n) => ({ start: [-99000, r.int(-500, 500)], goal: [99000, r.int(-500, 500)], ponds: [moved(round(Math.max(3, n), 90000, 60000), 0, 0)] }), breaks: 'Walking from edge to edge. The way bends at more than a thousand corners.', catches: ['try-every-line', 'Never walks along an edge', 'Swims from corner to corner of a pond'] },
    { name: 'Largest size, walls of water', size: 3000, make: (r, n) => { const k = Math.max(1, Math.min(15, Math.floor(n / 4))); return { start: [-98000, r.int(-50000, 50000)], goal: [98000, r.int(-50000, 50000)], ponds: range(0, k).map((i) => moved(round(Math.floor(n / k), 2500, 40000), Math.round((i - (k - 1) / 2) * 12000), (i % 2 ? 1 : -1) * r.int(33000, 39000))) } }, breaks: 'Passing each pond in the shortest way and looking at the next one only then. The ends of the walls stand now above, now below.', catches: ['try-every-line', 'Keeps all ponds on the same side'] },
  ],
  random(r, n) {
    if (n) {
      const k = Math.max(1, Math.min(30, Math.floor(n / 4))), size = Math.floor(n / k), cells = range(0, 36), at = []
      for (const _ of range(0, k)) at.push(cells.splice(r.int(0, cells.length - 1), 1)[0])
      return { start: [-100000, -100000 + r.int(0, 20000)], goal: [100000, 100000 - r.int(0, 20000)], ponds: at.map((c) => moved(round(size, r.int(2000, 14000), r.int(2000, 14000)), (c % 6) * 32000 - 80000 + r.int(-1500, 1500), Math.floor(c / 6) * 32000 - 80000 + r.int(-1500, 1500))) }
    }
    const size = r.pick([8, 12]), shapes = [], ends = []
    for (const _ of range(0, 8)) {
      const x = r.int(1, size - 1), y = r.int(3, 6), own = hull(range(0, r.int(3, 4)).map(() => [x + r.int(-3, 3), y + r.int(-4, 4)]))
      if (own.length > 2 && shapes.length < 3 && shapes.every((s) => apart(s, own))) shapes.push(own)
    }
    while (ends.length < 2) { const p = [ends.length ? r.int(size - 1, size + 3) : r.int(-3, 1), r.int(0, 9)]; if (shapes.every((s) => apart(s, [p]))) ends.push(p) }
    return { start: ends[0], goal: ends[1], ponds: shapes.map((s) => s.flat()) }
  },
  worst: (n) => ring(n, 30),
  approaches: [{ code: { js: `
function shortestWay(start, goal, ponds) {
  const shapes = [[start], [goal]];      // like ponds with one corner
  for (const pond of ponds) {
    const shape = [];
    for (let i = 0; i < pond.length; i += 2) shape.push([pond[i], pond[i + 1]]);
    shapes.push(shape);
  }
  const first = [], places = [];         // number of the first corner of each shape
  for (const shape of shapes) {
    first.push(places.length);
    places.push(...shape);
  }
  // Above 0: c lies on the left of the line from p to q.
  function side(p, q, c) {
    return (q[0] - p[0]) * (c[1] - p[1]) - (q[1] - p[1]) * (c[0] - p[0]);
  }
  const dist = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
  // Seen from p: on the left for 1, on the right for -1.
  function outermost(p, shape, k, hand) {
    for (let tries = 0, n = shape.length; tries < 2; tries++) {
      const g = (k + (tries ? n - 1 : 1)) % n, turn = hand * side(p, shape[k], shape[g]);
      if (turn < 0 || (turn === 0 && dist(p, shape[g]) >= dist(p, shape[k]))) continue;
      k = g;
      tries = -1;
    }
    return k;
  }

  const roads = places.map(() => []);
  shapes.forEach((mine, a) => {
    const left = shapes.map(() => 0), right = shapes.map(() => 0), n = mine.length;
    mine.forEach((p, i) => {
      const before = (i + n - 1) % n, after = (i + 1) % n, near = roads[first[a] + i];
      for (const k of [before, after]) near.push([first[a] + k, dist(p, mine[k])]);  //@ edge
      for (let b = 0; b < shapes.length; b++) {
        left[b] = outermost(p, shapes[b], left[b], 1);       //@ touch
        right[b] = outermost(p, shapes[b], right[b], -1);    //@ touch
      }
      for (let b = 0; b < shapes.length; b++) {
        for (const k of [left[b], right[b]]) {
          const q = shapes[b][k];
          // Is it the same pond, or does the line cut the one it comes from?
          if (b === a || side(p, q, mine[before]) * side(p, q, mine[after]) < 0) continue;     //@ own
          const wet = shapes.some((pond, c) => c !== a && c !== b                    //@ wet
            && side(p, q, pond[left[c]]) > 0 && side(p, q, pond[right[c]]) < 0       //@ wet
            && side(pond[left[c]], pond[right[c]], q) > 0);  //@ wet
          if (!wet) near.push([first[b] + k, dist(p, q)]);   //@ road
        }
      }
    });
  });

  const far = places.map(() => Infinity), heap = [];         // [way, place], the smallest on top
  function push(item) {
    let i = heap.push(item) - 1;
    for (let up; i && heap[(up = (i - 1) >> 1)][0] > item[0]; i = up) heap[i] = heap[up];
    heap[i] = item;
  }
  function pop() {
    const top = heap[0], item = heap.pop();
    for (let i = 0, k = 1; heap.length; i = k, k = 2 * i + 1) {
      if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++;
      if (k >= heap.length || heap[k][0] >= item[0]) { heap[i] = item; break; }
      heap[i] = heap[k];
    }
    return top;
  }
  far[0] = 0;
  push([0, 0]);
  for (;;) {
    const [way, i] = pop();              //@ nearest
    if (i === 1) return way;             //@ done
    if (way > far[i]) continue;
    for (const [j, size] of roads[i]) {  //@ on
      if (way + size < far[j]) {
        far[j] = way + size;
        push([far[j], j]);
      }
    }
  }
}
` } }],
}
