// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = ([x, y]) => `(${x}, ${y})`.replaceAll('-', '−')
const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
const twice = (shape) => shape.reduce((s, p, i) => s + turn(shape[0], shape.at(i - 1), p), 0)
function bow(n) {
  const h = Math.max(3, n >> 1), q = Math.max(4, Math.min(500, Math.floor(7900000 / (h * h)))), low = (i) => [3 * i - ((3 * h) >> 1), q * i * (i - h) + ((q * h * h) >> 3)], out = range(1, h).map(low), high = range(0, h).map((i) => { const [x, y] = low(i); return [x, y + (q >> 1)] }).reverse()
  return [...out, ...high, low(0)]
}
function star(r, n) {
  return range(0, n).map((i) => { const w = (2 * Math.PI * i) / n, far = r.pick([300000, 600000, 990000]); return [Math.round(far * Math.cos(w)), Math.round(far * Math.sin(w))] })
}
function seam(n) {
  const k = Math.max(1, n >> 2), step = Math.floor(1900000 / k), far = k * step, half = far >> 1
  return [...range(0, k).map((i) => [i * step, 0]), ...range(0, k).map((i) => [far, i * step]), ...range(0, k).map((i) => [far - i * step, far]), ...range(0, k).map((i) => [0, far - i * step])].map(([x, y]) => [x - half, y - half])
}
function comb(r, n) {
  const step = Math.max(1, Math.floor(1900000 / n)), teeth = range(0, n - 2).map((i) => [i * step - 950000, i % 2 ? r.int(-900000, -800000) : r.int(0, 900000)])
  return [[-950000, -950000], [(n - 3) * step - 950000, -950000], ...teeth.reverse()]
}
function simple(p) {
  const n = p.length, on = (a, b, c) => turn(a, b, c) === 0 && Math.min(a[0], b[0]) <= c[0] && c[0] <= Math.max(a[0], b[0]) && Math.min(a[1], b[1]) <= c[1] && c[1] <= Math.max(a[1], b[1])
  for (let i = 0; i < n; i++) {
    const a = p[i], b = p[(i + 1) % n]
    if (a[0] === b[0] && a[1] === b[1]) return false
    for (let j = 0; j < n; j++) {
      if (j === i || j === (i + 1) % n) continue
      const c = p[j], d = p[(j + 1) % n]
      if (on(a, b, c)) return false
      if (j > i + 1 && (j + 1) % n !== i && turn(a, b, c) > 0 !== turn(a, b, d) > 0 && turn(c, d, a) > 0 !== turn(c, d, b) > 0 && !on(a, b, d) && !on(c, d, a) && !on(c, d, b)) return false
    }
  }
  return twice(p) !== 0
}
const turned = (r, shape) => { const k = r.int(0, shape.length - 1), out = [...shape.slice(k), ...shape.slice(0, k)]; return r.chance(0.5) ? out.reverse() : out }
export default {
  level: 'hard',
  sections: ['linked-lists'],
  call: {
    name: 'cutCloth',
    takes: { corners: { type: 'int[][]', label: 'Corners of the cloth', min: -1000000, max: 1000000, least: 3, upTo: 2000, wide: 2, most: 9 } },
    gives: 'int[][]',
    valid({ corners }) {
      if (corners.some((p) => p.length !== 2)) return 'Every corner needs exactly two numbers, x and y.'
      if (!simple(corners)) return 'The sides must not touch or cross each other, and no corner may come twice.'
    },
  },
  same(got, want, { corners }) {
    const n = corners.length, way = Math.sign(twice(corners)), sides = new Map()
    if (!Array.isArray(got) || got.length !== n - 2) return false
    const add = (a, b, k) => { const key = a < b ? a * n + b : b * n + a; sides.set(key, (sides.get(key) ?? 0) + (a < b ? k : -k)) }
    for (const t of got) {
      if (!Array.isArray(t) || t.length !== 3 || t.some((i) => !Number.isInteger(i) || i < 0 || i >= n)) return false
      const s = turn(...t.map((i) => corners[i])) * way
      if (s === 0) return false
      t.forEach((a, k) => add(a, t[(k + 1) % 3], Math.sign(s)))
    }
    corners.forEach((_, i) => add(i, (i + 1) % n, -1))
    return [...sides.values()].every((v) => v === 0)
  },
  examples: [
    { in: { corners: [[1, 0], [10, 1], [11, 8], [7, 9], [6, 3], [3, 4], [4, 8], [0, 9]] }, out: [[1, 2, 3], [1, 3, 4], [0, 1, 4], [0, 4, 5], [7, 0, 5], [5, 6, 7]], why: 'Eight corners give six triangles. Here the five cuts go from 1 to 3, 1 to 4, 0 to 4, 0 to 5 and 5 to 7. A cut from 3 to 6 would leave the cloth, because corners 4 and 5 are dents.' },
    { in: { corners: [[5, 6], [8, 0], [4, 0], [0, 0]] }, out: [[0, 1, 2], [0, 2, 3]], why: 'The corner (4, 0) lies in the middle of the lower side, so the only cut goes from there to the top. The triangle of the other three corners would leave a rest without any area.' },
  ],
  hidden: [
    { name: 'Nothing to cut', in: { corners: [[-1000000, 1000000], [1000000, 1000000], [0, -1000000]] }, breaks: 'Cutting before looking, and products beyond 32 bits. Three corners are a triangle already, here given with the clock.', catches: ['Expects the corners against the clock'] },
    { name: 'An arrowhead', in: { corners: [[0, 0], [9, 4], [0, 8], [3, 4]] }, breaks: 'Starting a fan at the first corner. The only right cut goes from the tip to the dent.', catches: ['Cuts a fan from the first corner'] },
    { name: 'No dents, with the clock', in: { corners: [[0, 0], [-2, 4], [1, 8], [6, 9], [9, 3], [5, -1]] }, breaks: 'Taking each corner for a dent. Nothing is wrong with this shape, it only goes round the other way.', catches: ['Expects the corners against the clock'] },
    { name: 'Corners in the middle of sides', in: { corners: [[4, 0], [6, 2], [9, 0], [9, 5], [9, 8], [1, 8], [0, 8]] }, breaks: 'Not looking at (9, 5) and (1, 8), because they are no dents. If a cut runs along them, they are left without any triangle.', catches: ['Looks at real dents only', 'Forgets corners exactly on the cut'] },
    { name: 'A dent exactly on the cut', in: { corners: [[1, 0], [2, 1], [4, 1], [7, 2], [3, 2], [2, 3], [8, 3], [9, 6], [12, 1]] }, breaks: 'Asking only for corners strictly inside. Here some dents lie on the line between the neighbours of another corner.', catches: ['Forgets corners exactly on the cut'] },
    { name: 'A winding path', in: { corners: [[0, 0], [12, 0], [12, 10], [3, 10], [3, 5], [7, 5], [7, 7], [5, 7], [5, 8], [10, 8], [10, 2], [0, 2]] }, breaks: 'Taking each corner that is not a dent. Most triangles here would cover the gap between two turns of the path.', catches: ['Takes each corner that is not a dent'] },
    { name: 'A saw', in: { corners: [[0, 0], [16, 0], [16, 5], [13, 2], [12, 6], [9, 2], [8, 5], [5, 1], [4, 6], [1, 2], [0, 5]] }, breaks: 'Many ears next to many dents. After the first round the neighbours have changed, and some ears are none any more.', catches: ['Cuts all ears of a round at once'] },
    { name: 'A ragged edge', in: { corners: [[6, 2], [2, 0], [1, 0], [2, 7], [4, 4], [5, 6], [6, 5], [6, 6], [9, 7], [8, 3]] }, breaks: 'The same with the clock, and with tips that stand close to each other.', catches: ['Cuts all ears of a round at once', 'Takes each corner that is not a dent'] },
    { name: 'One corner inside each of four sides', in: { corners: [[7, 2], [10, 0], [5, 0], [0, 0], [0, 5], [0, 10], [2, 7], [4, 4]] }, breaks: 'Cutting off a flat corner. Its triangle has no area, and nothing else lies on its line here to forbid it.', catches: ['Takes flat corners for ears'] },
    { name: 'All traps in one shape', in: { corners: [[5, 3], [9, 3], [2, 0], [1, 1], [2, 7], [5, 6], [8, 5], [4, 3]] }, breaks: 'Each of the usual shortcuts. Flat corners, dents and ears are side by side here, so it hardly matters where you begin.', catches: ['Cuts a fan from the first corner', 'Takes each corner that is not a dent', 'Expects the corners against the clock', 'Looks at real dents only', 'Forgets corners exactly on the cut', 'Cuts all ears of a round at once', 'Takes flat corners for ears'] },
    { name: 'Forty corners', size: 40, make: (r, n) => ({ corners: turned(r, star(r, n)) }), breaks: 'Long tips and deep dents in any order.', catches: ['Cuts a fan from the first corner'] },
    { name: 'Largest size, two bows', size: 2000, make: (r, n) => ({ corners: bow(n) }), breaks: 'Searching for an ear from the start after each cut. Here only the two tips have one, a thousand corners away.', catches: ['ear-after-ear: cpp, js, python'], near: ['ear-after-ear: java'] },
    { name: 'Largest size, a star', size: 2000, make: (r, n) => ({ corners: turned(r, star(r, n)) }), breaks: 'Hundreds of dents, and triangles that are long and very thin.', catches: ['Cuts a fan from the first corner'] },
    { name: 'Largest size, corners all along a square', size: 2000, make: (r, n) => ({ corners: turned(r, seam(n)) }), breaks: 'Ignoring corners on a straight side. Only four corners of this square can be ears at the beginning.', catches: ['Looks at real dents only', 'Forgets corners exactly on the cut'] },
    { name: 'Largest size, a comb', size: 2000, make: (r, n) => ({ corners: turned(r, comb(r, n)) }), breaks: 'A thousand teeth side by side, each of them narrow and high.', catches: ['Takes each corner that is not a dent'] },
  ],
  random(r, n) {
    if (n) return { corners: turned(r, star(r, Math.max(3, Math.min(2000, n)))) }
    for (;;) {
      const k = r.int(3, 8), high = r.pick([4, 8, 12]), p = range(0, k).map(() => [r.int(0, high), r.int(0, high)])
      for (let t = 0; t < 40; t++) {
        if (simple(p)) return { corners: p }
        const [i, j] = [r.int(0, k - 1), r.int(0, k - 1)].sort((a, b) => a - b)
        p.splice(i, j - i + 1, ...p.slice(i, j + 1).reverse())
      }
    }
  },
  worst: (n) => ({ corners: bow(Math.max(6, n)) }),
  approaches: [{ code: { js: `
function cutCloth(corners) {
  const n = corners.length;
  let before = corners.map((_, i) => (i || n) - 1);
  let after = corners.map((_, i) => (i + 1) % n);

  function turn(a, b, c) {               // above 0 if c is on the left of the way from a to b
    const p = corners[a], q = corners[b], r = corners[c];
    return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  }

  let area = 0;
  for (let i = 1; i < n; i++) area += turn(0, i - 1, i);
  if (area < 0) [before, after] = [after, before];           // now it goes against the clock
  const dents = new Set();
  for (let i = 0; i < n; i++) if (turn(before[i], i, after[i]) <= 0) dents.add(i); //@ dents

  function isEar(v) {
    const a = before[v], c = after[v];
    if (dents.has(v)) return false;
    for (const p of dents) {
      if (turn(c, a, p) >= 0 && turn(a, v, p) >= 0 && turn(v, c, p) >= 0) {
        if (p !== a && p !== c) return false;
      }
    }
    return true;
  }

  const ear = corners.map((_, i) => isEar(i));               //@ ears
  const ready = corners.map((_, i) => i).filter((i) => ear[i]), out = [];
  while (out.length < n - 2) {
    const v = ready.pop(), a = before[v], c = after[v];
    if (!ear[v]) continue;
    out.push([a, v, c]);                                     //@ cut
    ear[v] = false;
    after[a] = c;                                            //@ cut
    before[c] = a;                                           //@ cut
    for (const p of [a, c]) {
      if (turn(before[p], p, after[p]) > 0) dents.delete(p); //@ dents
    }
    for (const p of [a, c]) {
      ear[p] = isEar(p);                                     //@ again
      if (ear[p]) ready.push(p);
    }
  }
  return out;                                                //@ done
}
` } }],
}
