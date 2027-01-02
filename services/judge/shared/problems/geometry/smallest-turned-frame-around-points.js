// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = ([x, y]) => `(${x}, ${y})`.replaceAll('-', '−')
const round = (v) => String(Math.round(v * 100) / 100).replace('-', '−')
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a))
function rounded(n) {
  const far = Math.ceil(Math.sqrt(n / 1.8)) + 3, ways = []
  for (let a = -far; a <= far; a++) for (let b = 0; b <= far; b++) if ((b > 0 || a > 0) && gcd(a, b) === 1) ways.push([a, b])
  ways.sort((s, t) => s[0] * s[0] + s[1] * s[1] - t[0] * t[0] - t[1] * t[1])
  const some = ways.slice(0, n >> 1).sort((s, t) => Math.atan2(s[1], s[0]) - Math.atan2(t[1], t[0]))
  const all = [...some, ...some.map(([a, b]) => [-a, -b])], sum = some.reduce(([x, y], [a, b]) => [x + a, y + b], [0, 0]), list = []
  let x = -Math.round(sum[0] / 2), y = -Math.round(sum[1] / 2)
  for (const [a, b] of all) { list.push([2 * x + y, 3 * y]); x += a; y += b }
  while (list.length < n) list.push([0, 0])
  return list
}
export default {
  level: 'very hard',
  sections: ['two-pointers', 'sorting'],
  call: {
    name: 'smallestFrame',
    takes: { pins: { type: 'int[][]', label: 'Places of the pins', min: -10000000, max: 10000000, least: 1, upTo: 100000, wide: 2, most: 8 } },
    gives: 'double',
    valid({ pins }) { if (pins.some((p) => p.length !== 2)) return 'Every pin needs exactly two numbers, x and y.' },
  },
  examples: [
    { in: { pins: [[1, 0], [6, 6], [0, 2], [4, 7], [4, 4], [7, 2]] }, out: 39.6, why: 'One side runs through (1, 0) and (7, 2). An upright frame would have an area of 7 · 7 = 49.' },
    { in: { pins: [[0, 4], [2, 0], [6, 2], [4, 6], [3, 3]] }, out: 20, why: 'A turned square fits exactly around the pins. Its area is 20, upright it would be 36.' },
    { in: { pins: [[-4, -1], [2, 2], [0, 1], [6, 4]] }, out: 0, why: 'All pins lie on one line, so a frame without any height is enough.' },
  ],
  hidden: [
    { name: 'A single pin', in: { pins: [[7, -3]] }, breaks: 'A fence with one corner. There is no edge to begin with, and the answer is 0.' },
    { name: 'The same places twice', in: { pins: [[1, 1], [5, 3], [1, 1], [2, 6], [5, 3], [2, 6]] }, breaks: 'Edges without any length. Equal places lead to a division by 0 if they stay in the fence.', catches: ['Lays the frame upright only'] },
    { name: 'Flat, but not the smallest', in: { pins: [[8, 6], [12, 1], [5, 0], [3, 3], [7, 2]] }, breaks: 'Choosing the frame with the smallest height. A slightly higher one is shorter and has less area.', catches: ['Takes the frame with the smallest height'] },
    { name: 'The longest edge is the wrong one', in: { pins: [[10, 0], [8, 4], [8, 3], [7, 2], [4, 5]] }, breaks: 'Trying only the longest edge of the fence. That gives 22.4, and a shorter edge gives 16.5.', catches: ['Uses the longest edge of the fence only'] },
    { name: 'The corners of the largest board', in: { pins: [[10000000, 10000000], [-10000000, 10000000], [-10000000, -10000000], [10000000, -10000000], [0, 0]] }, breaks: 'Products in 32 bits. Each side is 20 million long, and its square is 400 trillion.', catches: ['Keeps the products in 32 bits'] },
    { name: 'A needle', in: { pins: [[-10000000, -10000000], [10000000, 9999999], [0, 1]] }, breaks: 'Turning in small steps. The frame is 28 million long and only about one wide, so the direction has to be exact.', catches: ['Turns in steps of one degree', 'Lays the frame upright only'] },
    { name: 'Forty on something round', size: 40, make: (r, n) => ({ pins: r.shuffle(rounded(n)) }), breaks: 'A helper that begins at the wrong place. On a round fence each of the three has a long way to go.', catches: ['Lets the left helper begin beside the first edge'] },
    { name: 'Two hundred pins', size: 200, make: (r, n) => ({ pins: range(0, n).map(() => { const x = r.int(-60, 60), y = r.int(-25, 25); return [2 * x - y, x + 2 * y] }) }), breaks: 'Every guess about the best direction. Most pins lie inside, and the cloud is slanted.', catches: ['Lays the frame upright only', 'Turns in steps of one degree'] },
    { name: 'Largest size, all at the outside', size: 100000, make: (r, n) => ({ pins: r.shuffle(rounded(n)) }), breaks: 'Looking at the whole fence for each edge. It has 100,000 corners here, which makes 10 billion looks.', catches: ['every-edge-every-corner', 'Keeps the products in 32 bits'] },
    { name: 'Largest size, a turned grid', size: 100000, make: (r, n) => ({ pins: r.shuffle(range(0, n).map((k) => { const i = k % 400, j = Math.floor(k / 400); return [23 * i - 7 * j - 2000, 7 * i + 23 * j - 4000] })) }), want: () => 399 * 249 * 578, breaks: 'Hundreds of pins on each edge. If they stay in the fence, two edges in a row have the same direction.', catches: ['Lays the frame upright only', 'Turns in steps of one degree'] },
    { name: 'Largest size, all on one line', size: 100000, make: (r, n) => ({ pins: r.shuffle(range(0, n).map((i) => [199 * i - 9950000, 9000000 - 180 * i])) }), want: () => 0, breaks: 'A fence without any inside. Helpers that wait for a turn to the other side would never stop.' },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Sorting too slowly, or keeping pins that lie inside. Only about sixty are on the fence.' },
  ],
  random(r, n) {
    if (n) return { pins: range(0, n).map(() => [r.int(-10000000, 10000000), r.int(-10000000, 10000000)]) }
    const k = r.int(2, 7), pins = range(0, k).map(() => [r.int(0, 9), r.int(0, 9)])
    if (r.chance(0.1)) pins.forEach((p) => { p[1] = 9 - p[0] })
    return { pins }
  },
  worst: (n) => ({ pins: rounded(n) }),
  approaches: [{ code: { js: `
function half(points) {                  // the lower side, seen in this direction
  const out = [];
  for (const c of points) {
    while (out.length > 1) {
      const a = out[out.length - 2], b = out[out.length - 1];
      if ((b[0] - a[0]) * (c[1] - a[1]) > (b[1] - a[1]) * (c[0] - a[0])) break;
      out.pop();                         // no turn to the left, so b goes
    }
    out.push(c);
  }
  return out.slice(0, -1);
}

function smallestFrame(pins) {
  const sorted = [...pins].sort((a, b) => a[0] - b[0] || a[1] - b[1]);        //@ sort
  const ring = [...half(sorted), ...half([...sorted].reverse())];             //@ fence
  const h = ring.length, p = [...ring, ...ring, ...ring];  // so that no helper has to jump
  if (h < 3) return 0;
  // How far the way from a to b leads along (dx, dy), and how far to the left of it
  const along = (dx, dy, a, b) => dx * (b[0] - a[0]) + dy * (b[1] - a[1]);
  const away = (dx, dy, a, b) => dx * (b[1] - a[1]) - dy * (b[0] - a[0]);
  let best = Infinity, r = 1, t = 1, l = 1;
  for (let i = 0; i < h; i++) {
    const dx = p[i + 1][0] - p[i][0], dy = p[i + 1][1] - p[i][1];             //@ edge
    while (along(dx, dy, p[r], p[r + 1]) > 0) r++;                            //@ right
    t = Math.max(t, r);
    while (away(dx, dy, p[t], p[t + 1]) > 0) t++;                             //@ top
    l = Math.max(l, t);
    while (along(dx, dy, p[l], p[l + 1]) < 0) l++;                            //@ left
    const area = along(dx, dy, p[l], p[r]) * away(dx, dy, p[i], p[t]);
    best = Math.min(best, area / (dx * dx + dy * dy));                        //@ best
  }
  return best;                                                                //@ done
}
` } }],
}
