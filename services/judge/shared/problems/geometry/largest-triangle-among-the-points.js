// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = ([x, y]) => `(${x}, ${y})`.replaceAll('-', '−')
const common = (a, b) => { while (b) [a, b] = [b, a % b]; return Math.abs(a) }
function manyCorners(n) {
  const far = Math.min(29, Math.sqrt(n / 1.9) + 1), s = Math.floor(far), steps = []
  for (let x = -s; x <= s; x++) for (let y = -s; y <= s; y++) if (x * x + y * y <= far * far && common(x, y) === 1) steps.push([x, y])
  steps.sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]))
  let x = 0, y = 0
  const way = steps.map(([u, v]) => [(x += u), (y += v)]), low = [0, 1].map((k) => Math.min(...way.map((p) => p[k]))), high = [0, 1].map((k) => Math.max(...way.map((p) => p[k])))
  const grow = Math.max(1, Math.floor(10000 / Math.max(high[0] - low[0], high[1] - low[1], 1)))
  return way.map((p) => p.map((v, k) => (v - low[k]) * grow - Math.floor(((high[k] - low[k]) * grow) / 2))).slice(0, n)
}
export default {
  level: 'hard',
  sections: ['two-pointers'],
  call: {
    name: 'largestWeb',
    takes: { twigs: { type: 'int[][]', label: 'Places of the tips', min: -5000, max: 5000, least: 3, upTo: 5000, wide: 2, most: 8 } },
    gives: 'int',
    valid({ twigs }) { if (twigs.some((p) => p.length !== 2)) return 'Every tip needs exactly two numbers, x and y.' },
  },
  examples: [
    { in: { twigs: [[4, 1], [12, 7], [0, 5], [6, 9], [0, 2], [12, 0], [10, 2]] }, out: 96, why: 'The triangle on (0, 2), (12, 0) and (6, 9) has an area of 48, and no other one is larger.' },
    { in: { twigs: [[5, -2], [1, 0], [-3, 2], [5, -2], [3, -1]] }, out: 0, why: 'All tips lie on one line, two of them at the same place. Whatever the spider chooses, the web has no area.' },
  ],
  hidden: [
    { name: 'All at one place', in: { twigs: [[-4, 7], [-4, 7], [-4, 7]] }, breaks: 'Code that takes for granted that two twigs lie apart. All of them lie on one spot, so no triangle covers any ground.' },
    { name: 'One beside the line', in: { twigs: [[0, 0], [2, 2], [5, 5], [1, 1], [2, 3], [4, 4]] }, breaks: 'Places on an edge of the fence. Five of the six stand in a row, and only the outer two of them belong to the best triangle.', catches: ['Leaves out the last corner of the fence'] },
    { name: 'One tip inside three others', in: { twigs: [[3, 2], [1, 7], [-2, -1], [8, 1]] }, breaks: 'A loop over the fence that ends too early. It has three corners, and every one of them is needed.', catches: ['Leaves out the last corner of the fence'] },
    { name: 'Farthest apart, and still not in it', in: { twigs: [[11, 4], [6, 8], [4, 0], [10, 0], [2, 1], [9, 7], [5, 5]] }, breaks: 'Starting with the longest side. The two tips that are farthest apart are not both corners of the best triangle.', catches: ['Starts with the two tips farthest apart', 'Takes the outermost tip of each direction'] },
    { name: 'Eight that mislead three helpers', in: { twigs: [[1369, -3025], [-3899, 1027], [3236, 1888], [-977, -3162], [836, 3005], [4254, -2234], [-3459, 1616], [3729, 1213]] }, breaks: 'Three helpers that walk round once, also when they go back and forth between two of them. From every start they end at 33,344,018 instead of 33,446,768.', catches: ['Walks round once with all three'] },
    { name: 'The same eight in a mirror', in: { twigs: [[-1369, -3025], [3899, 1027], [-3236, 1888], [977, -3162], [-836, 3005], [-4254, -2234], [3459, 1616], [-3729, 1213]] }, breaks: 'The same three helpers when they walk the other way round. The shape before this one lets them through then.' },
    { name: 'Eight on a slanted ring', in: { twigs: [[50, 2], [-37, -37], [-12, 24], [62, 26], [-14, -33], [62, 21], [47, 37], [-61, -18]] }, breaks: 'Once more the shortcut with three helpers, this time on a ring that leans to the right.', catches: ['Walks round once with all three'] },
    { name: 'The same tip twice on the fence', in: { twigs: [[0, 0], [9, -3], [9, -3], [14, 2], [14, 2], [12, 8], [12, 8], [3, 9]] }, breaks: 'A helper that stops when the next corner is no better. With two tips at one place the next one is equal, and the better one comes behind it.', catches: ['Stops at two tips in the same place'] },
    { name: 'Every tip twice', in: { twigs: [[-2, -5], [9, -3], [4, -2], [-4, 3], [1, -5], [-2, -5], [9, -3], [4, -2], [-4, 3], [1, -5]] }, breaks: 'Equal places again, now all around. Two corners at one place make a triangle without an area.', catches: ['Stops at two tips in the same place'] },
    { name: 'Nine on something flat', in: { twigs: [[8, 0], [-8, 1], [2, -4], [3, 4], [-8, -1], [7, -3], [-2, 4], [8, 1], [-5, -3]] }, breaks: 'Three helpers that only go on while it gets better and never go back. They end with 89 instead of 97.', catches: ['Walks round once with all three'] },
    { name: 'Sixty on something round', size: 60, make: (r, n) => ({ twigs: r.shuffle(range(0, n).map(() => { const w = r.int(0, 62831) / 10000; return [Math.round(4800 * Math.cos(w)), Math.round(3100 * Math.sin(w))] })) }), breaks: 'Corners in equal distances along the fence, or the two outermost ones. Here all tips are on the fence, close together in some places and far apart in others.', catches: ['Takes three corners in equal distances'] },
    { name: 'Largest size, as many corners as fit', size: 5000, make: (r, n) => { const ring = manyCorners(n); return { twigs: r.shuffle([...ring, ...range(ring.length, n).map(() => [r.int(-2500, 2500), r.int(-2500, 2500)])]) } }, breaks: 'Trying every third corner for every pair. This fence has about 1,600 corners, and they make 680 million triangles.', catches: ['every-three', 'fence-and-every-three: python'], near: ['fence-and-every-three: js, java, cpp'] },
    { name: 'Largest size, three at the outside', size: 5000, make: (r, n) => ({ twigs: r.shuffle([[-5000, -4990], [4999, -5000], [700, 5000], ...range(3, n).map(() => [r.int(-1500, 1500), r.int(-4800, 0)])]) }), want: () => 99947010, breaks: 'Looking at tips inside. Only three of 5,000 matter.', catches: ['every-three', 'Leaves out the last corner of the fence'] },
    { name: 'Largest size, on the edge of a square', size: 5000, make: (r, n) => ({ twigs: r.shuffle([[-5000, -5000], [5000, -5000], [5000, 5000], [-5000, 5000], ...range(4, n).map((i) => { const t = r.int(-5000, 5000); return [[t, -5000], [5000, t], [t, 5000], [-5000, t]][i % 4] })]) }), want: () => 100000000, breaks: 'Keeping tips that lie on an edge of the fence. Then it has thousands of corners instead of four, many of them twice.', catches: ['every-three'] },
    { name: 'Largest size, all on one line', size: 5000, make: (r, n) => ({ twigs: r.shuffle(range(0, n).map((i) => [(i % 2500) * 2 - 2500, 1600 - (i % 2500)])) }), want: () => 0, breaks: 'A fence without any area. It has two corners, so no third one can be found.', catches: ['every-three'] },
  ],
  random(r, n) {
    if (n) return { twigs: range(0, n).map(() => [r.int(-5000, 5000), r.int(-5000, 5000)]) }
    const k = r.int(3, 8), high = r.chance(0.2) ? 3 : 9, twigs = range(0, k).map(() => [r.int(0, high), r.int(0, high)])
    if (r.chance(0.12)) twigs.forEach((p) => { p[1] = 9 - 2 * p[0] })
    return { twigs }
  },
  worst(n) { const ring = manyCorners(n); return { twigs: [...ring, ...range(ring.length, n).map((i) => [(i * 7) % 900, (i * 11) % 700])] } },
  approaches: [{ code: { js: `
function turn(a, b, c) {                 // twice the area of a, b, c, above 0 for a left turn
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function fence(twigs) {                  // the corners around all tips, against the clock
  const order = [...twigs].sort((a, b) => a[0] - b[0] || a[1] - b[1]), ring = [];
  for (const way of [order, [...order].reverse()]) {
    const start = ring.length;
    for (const p of way) {
      while (ring.length > start + 1 && turn(ring.at(-2), ring.at(-1), p) <= 0) ring.pop();
      ring.push(p);
    }
    ring.pop();
  }
  return ring;
}

function largestWeb(twigs) {
  const f = fence(twigs), h = f.length;                      //@ fence
  let best = 0;                                              //@ fence
  for (let i = 0; i < h - 2; i++) {
    let k = i + 2;
    for (let j = i + 1; j < h - 1; j++) {
      const dx = f[j][0] - f[i][0], dy = f[j][1] - f[i][1];
      k = Math.max(k, j + 1);
      while (k < h - 1 && dx * (f[k + 1][1] - f[k][1]) > dy * (f[k + 1][0] - f[k][0])) {
        k++;                             // the next edge leads away from the line     //@ further
      }
      const twice = turn(f[i], f[j], f[k]);                  //@ area
      if (twice > best) {
        best = twice;                                        //@ best
      }
    }
  }
  return best;                                               //@ end
}
` } }],
}
