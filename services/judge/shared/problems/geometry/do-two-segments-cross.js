// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const name = (p) => `(${p[0]}, ${p[1]})`
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a))
export default {
  level: 'medium',
  call: {
    name: 'doesItHit',
    takes: {
      a: { type: 'int[]', label: 'The tunnel begins at', min: -30000000, max: 30000000, least: 2, upTo: 2, most: 2 },
      b: { type: 'int[]', label: 'and ends at', min: -30000000, max: 30000000, least: 2, upTo: 2, most: 2 },
      c: { type: 'int[]', label: 'The pipe begins at', min: -30000000, max: 30000000, least: 2, upTo: 2, most: 2 },
      d: { type: 'int[]', label: 'and ends at', min: -30000000, max: 30000000, least: 2, upTo: 2, most: 2 },
    },
    gives: 'bool',
    valid({ a, b, c, d }) {
      if ([a, b, c, d].some((p) => p.length !== 2)) return 'Every place needs exactly two numbers, x and y.'
      if ((a[0] === b[0] && a[1] === b[1]) || (c[0] === d[0] && c[1] === d[1])) return 'Tunnel and pipe must each have two different ends.'
    },
  },
  examples: [
    { in: { a: [1, 1], b: [9, 5], c: [2, 6], d: [7, 1] }, out: true, why: 'They cross at (5, 3), which lies between the ends of both.' },
    { in: { a: [0, 0], b: [4, 4], c: [2, 9], d: [8, 3] }, out: false, why: 'The tunnel would reach the pipe if it went on, but it ends at (4, 4).' },
    { in: { a: [0, 5], b: [4, 3], c: [2, 0], d: [6, 6] }, out: true, why: 'The tunnel ends exactly at the pipe. Touching counts.' },
    { in: { a: [1, 2], b: [7, 5], c: [5, 4], d: [11, 7] }, out: true, why: 'Both run along the same line. The part from (5, 4) to (7, 5) belongs to both.' },
    { in: { a: [0, 2], b: [4, 2], c: [9, 2], d: [6, 2] }, out: false, why: 'Here they are on one line as well, but between (4, 2) and (6, 2) there is a gap.' },
  ],
  cases: [
    { name: 'One upright, one level', in: { a: [3, 0], b: [3, 6], c: [0, 2], d: [8, 2] } },
    { name: 'Upright on one line, a gap between', in: { a: [2, 0], b: [2, 3], c: [2, 9], d: [2, 4] } },
    { name: 'Upright, one inside the other', in: { a: [5, 9], b: [5, 0], c: [5, 3], d: [5, 6] } },
    { name: 'Side by side in the same direction', in: { a: [0, 0], b: [6, 3], c: [2, 2], d: [8, 5] } },
    { name: 'On one line, touching at the ends', in: { a: [8, 1], b: [5, 3], c: [2, 5], d: [5, 3] } },
    { name: 'A long pipe, but too short', in: { a: [0, 0], b: [990000, 330000], c: [440000, 770000], d: [550000, 220000] } },
    { name: 'The pipe ends at the tunnel', in: { a: [-4, 2], b: [5, -1], c: [2, 0], d: [3, 7] } },
    { name: 'Corner to corner, both ways', in: { a: [-30000000, -30000000], b: [30000000, 30000000], c: [-30000000, 30000000], d: [30000000, -30000000] } },
    { name: 'A hair short, over the whole width', in: { a: [-30000000, -30000000], b: [30000000, 29999999], c: [0, 0], d: [-30000000, 30000000] } },
    { name: 'A touch, with a slope of 4 to 5', in: { a: [0, 6], b: [9, 6], c: [4, 6], d: [9, 2] } },
    { name: 'Both drawn from the far end', in: { a: [30000000, 30000000], b: [-30000000, -30000000], c: [30000000, -30000000], d: [-30000000, 30000000] } },
  ],
  large: [1000, 30000000],
  random(r, n) {
    for (;;) {
      const at = () => (n ? [r.int(-n, n), r.int(-n, n)] : [r.int(-2, 10), r.int(-1, 7)])
      const a = at(), b = at(), g = gcd(b[0] - a[0], b[1] - a[1]), step = [(b[0] - a[0]) / g, (b[1] - a[1]) / g]
      const near = (k) => [a[0] + step[0] * k, a[1] + step[1] * k]
      const c = r.chance(0.5) ? near(r.int(-2, g + 2)) : at(), d = r.chance(0.3) ? near(r.int(-2, g + 2)) : at()
      if (n && r.chance(0.5)) c[1] += r.pick([-1, 1])
      const top = n ?? 14
      if (g && [c, d].every((p) => p.every((v) => Number.isInteger(v) && Math.abs(v) <= top)) && (c[0] !== d[0] || c[1] !== d[1])) return { a, b, c, d }
    }
  },
  worst: (n) => ({ a: [-n, -n], b: [n, n - 1], c: [n, n], d: [-n, 1 - n] }),
  approaches: [{ code: { js: `
function overlap(p, q, r, s) {
  const begin = Math.max(Math.min(p, q), Math.min(r, s));
  const end = Math.min(Math.max(p, q), Math.max(r, s));
  return begin <= end;
}

function side(a, b, p) {
  return Math.sign((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
}

function doesItHit(a, b, c, d) {
  for (const k of [0, 1]) {
    if (!overlap(a[k], b[k], c[k], d[k])) return false;   //@ reach no-reach
  }
  if (side(a, b, c) * side(a, b, d) > 0) return false;    //@ pipe no-pipe
  if (side(c, d, a) * side(c, d, b) > 0) return false;    //@ tunnel no-tunnel
  return true;                                     //@ yes
}
` } }],
}
