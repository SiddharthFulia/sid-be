// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = ([x, y]) => `(${x}, ${y})`.replaceAll('-', '−')
const lined = (fences) => fences.map(([a, b, c, d]) => (a < c || (a === c && b < d) ? [a, b, c, d] : [c, d, a, b]))
const side = (f, x, y) => (f[2] - f[0]) * (y - f[1]) - (f[3] - f[1]) * (x - f[0])
const before = (p, q) => p[0] < q[0] || (p[0] === q[0] && p[1] < q[1])
const on = (f, p) => side(f, ...p) === 0 && !before(p, f) && !before(f.slice(2), p)
function apart(f, g) {
  const a = [f.slice(0, 2), f.slice(2)], b = [g.slice(0, 2), g.slice(2)], same = a.flatMap((p) => b.filter((q) => p[0] === q[0] && p[1] === q[1])).length
  if (same === 2) return false
  const touch = a.filter((p) => on(g, p)).length + b.filter((p) => on(f, p)).length
  if (same === 1) return touch === 2
  return !touch && !(side(f, ...b[0]) > 0 !== side(f, ...b[1]) > 0 && side(g, ...a[0]) > 0 !== side(g, ...a[1]) > 0)
}
function net(r, n) {
  const w = Math.ceil(Math.sqrt(n / 1.3)) + 1, step = Math.floor(2000000 / (w + 2)), base = Math.floor(1.5 * step) - 1000000, off = Math.floor(step / 5), fences = [], points = []
  const spot = range(0, w).map((i) => range(0, w).map((j) => [base + i * step + r.int(-off, off), base + j * step + r.int(-off, off)]))
  let left = 2 * w * (w - 1)
  for (let i = 0; i < w; i++) for (let j = 0; j < w; j++) for (const q of [spot[i + 1]?.[j], spot[i][j + 1]]) if (q && r.int(1, left--) <= n - fences.length) fences.push(r.int(0, 1) ? [...spot[i][j], ...q] : [...q, ...spot[i][j]])
  for (let k = Math.min(2 * n, 100000); k; k--) points.push(range(0, 2).map(() => base + r.int(-1, w - 1) * step + Math.floor(step / 2) + r.int(-off, off)))
  return { fences, points }
}
function shelves(n) {
  const k = Math.ceil(n / 2.6) + 2, gap = Math.floor(1800000 / k), at = (i) => i * gap - 920000, fences = [], m = Math.min(2 * n, 100000)
  for (let i = 0; i < k; i++) {
    fences.push([-950000, at(i), 950000, at(i) + 38000], [-950000, at(i), -950000, at(i + 1)])
    if ((i * 7919) % 3) fences.push([950000, at(i) + 38000, 950000, at(i + 1) + 38000])
  }
  return { fences: fences.slice(0, n), points: range(0, m).map((i) => { const x = ((i * 48271) % 1800000) - 900000, s = k - 3 - ((i * 7907) % Math.ceil(k / 2)); return [x, at(s) + Math.floor((38000 * (x + 950000)) / 1900000) + Math.ceil(gap / 2)] }) }
}
function nested(r, n) {
  const k = Math.max(1, Math.floor(n / 4)), g = Math.floor(990000 / (k + 1))
  return {
    fences: range(0, k).flatMap((i) => { const h = (i + 1) * g; return [[-h, -h, h, -h], [h, h, h, -h], [h, h, -h, h], [-h, -h, -h, h]] }),
    points: range(0, Math.min(2 * n, 100000)).map(() => { const h = r.int(0, k) * g + (g >> 1), v = r.int(-h, h); return r.pick([[h, v], [-h, v], [v, h], [v, -h]]) }),
  }
}
function islands(r, n) {
  const k = Math.max(1, Math.floor(n / 3)), w = Math.ceil(Math.sqrt(k)), step = Math.floor(2000000 / w), e = Math.floor(step / 10), at = (i) => [(i % w) * step - 1000000, Math.floor(i / w) * step - 1000000]
  return {
    fences: range(0, k).flatMap((i) => { const [x, y] = at(i), c = [[2, 2], [8, 3], [5, 8]].map(([u, v]) => [x + u * e + r.int(0, e), y + v * e + r.int(0, e)]); return c.map((p, j) => [...p, ...c[(j + 1) % 3]]) }),
    points: range(0, Math.min(2 * n, 100000)).map(() => { const [x, y] = at(r.int(0, k - 1)); return r.int(0, 1) ? [x + 5 * e + r.int(0, e), y + 5 * e + r.int(0, e)] : [x + r.int(0, e), y + r.int(0, 9 * e)] }),
  }
}
export default {
  level: 'very hard',
  sections: ['search-trees', 'offline-methods'],
  call: {
    name: 'sameField',
    takes: {
      fences: { type: 'int[][]', wide: 4, label: 'Fences', min: -1000000, max: 1000000, least: 0, upTo: 50000, most: 12 },
      points: { type: 'int[][]', wide: 2, label: 'Points', min: -1000000, max: 1000000, least: 1, upTo: 100000, most: 6 },
    },
    gives: 'int[]',
    valid({ fences, points }) {
      if (fences.some(([a, b, c, d]) => a === c && b === d)) return 'The two ends of a fence have to be different places.'
      if (fences.length > 400) return
      const line = lined(fences)
      if (line.some((f, i) => line.slice(0, i).some((g) => !apart(f, g)))) return 'Two fences may only meet at an end of both, and must not cross.'
      if (points.some((p) => line.some((f) => on(f, p)))) return 'No point may lie on a fence.'
    },
  },
  examples: [
    { in: { fences: [[2, 11, 0, 2], [0, 2, 13, 0], [0, 2, 5, 5], [14, 10, 2, 11], [13, 0, 14, 10], [8, 3, 12, 4], [12, 4, 10, 8], [10, 8, 8, 3]], points: [[4, 9], [6, 2], [10, 5], [17, 5]] }, out: [0, 0, 2, 3], why: 'The fence to (5, 5) ends in the middle of the field, so you can walk round it from (4, 9) to (6, 2). The point (10, 5) lies in a field of its own, like an island in the large one.' },
    { in: { fences: [[0, 0, 0, 6], [5, 3, 0, 6], [0, 0, 5, 3], [10, 0, 10, 6], [5, 3, 10, 6], [10, 0, 5, 3]], points: [[2, 3], [8, 3], [5, 7], [5, -1]] }, out: [0, 1, 2, 2], why: 'The two fields touch only in (5, 3), and nobody gets through there. The last two points lie outside, and you can walk round everything from one to the other.' },
    { in: { fences: [[8, 1, 2, 1], [2, 1, 2, 7], [2, 7, 8, 7]], points: [[5, 4], [11, 4]] }, out: [0, 0], why: 'Three sides of a square do not close a field. The right side is open.' },
  ],
  hidden: [
    { name: 'No fence at all', in: { fences: [], points: [[3, 3], [-4, 0], [3, 3]] }, breaks: 'Expecting at least one fence. Without any, all points lie in the open land.' },
    { name: 'One single point', in: { fences: [[-2, 0, 3, 0], [3, 0, 0, 4], [0, 4, -2, 0]], points: [[0, 2]] }, breaks: 'Expecting at least two points. A single one is always the first of its field.' },
    { name: 'One single fence', in: { fences: [[0, 0, 6, 4]], points: [[2, 5], [4, 0], [9, 9]] }, breaks: 'Taking the two sides of a fence for two fields. You can walk round both ends.', catches: ['Looks only at the fence right below', 'Counts the fences below, odd or even'] },
    { name: 'A field in a field in a field', in: { fences: [[0, 0, 20, 1], [20, 1, 9, 20], [9, 20, 0, 0], [4, 3, 15, 3], [15, 3, 9, 15], [9, 15, 4, 3], [7, 5, 12, 5], [12, 5, 9, 10], [9, 10, 7, 5]], points: [[9, 7], [9, 12], [9, 17], [9, 4], [9, 2], [0, 20]] }, breaks: 'Two kinds of ground, inside and outside. Here there are four fields, one in the other.', catches: ['Numbers the fields instead of naming a point', 'Counts the fences below, odd or even', 'Looks only at the fence right below'] },
    { name: 'Four fields round one place', in: { fences: [[5, 5, 10, 10], [5, 5, 10, 0], [5, 5, 0, 10], [5, 5, 0, 0], [0, 0, 0, 10], [10, 10, 0, 10], [10, 0, 10, 10], [0, 0, 10, 0]], points: [[1, 5], [5, 9], [9, 5], [5, 1], [5, 12], [-3, 5]] }, breaks: 'Taking the fences at one end in the order of the list. They have to be sorted round that end.', catches: ['Takes the fences at an end as they are given'] },
    { name: 'Two rooms with a wall between them', in: { fences: [[0, 0, 6, 0], [6, 0, 12, 0], [0, 8, 6, 8], [6, 8, 12, 8], [0, 0, 0, 8], [6, 0, 6, 8], [12, 0, 12, 8]], points: [[3, 4], [9, 4], [6, 11], [6, -2], [0, 9]] }, breaks: 'Upright fences. They lie above or below nothing, and still they divide the two rooms.', catches: ['Leaves out the upright fences'] },
    { name: 'A snail', in: { fences: [[0, 0, 20, 0], [20, 0, 20, 18], [20, 18, 4, 18], [4, 18, 4, 5], [4, 5, 15, 5], [15, 5, 15, 13], [15, 13, 9, 13], [9, 13, 9, 9]], points: [[12, 9], [6, 10], [17, 9], [10, 2], [2, 9], [10, 30]] }, breaks: 'A path that winds into the middle. It is open, so all of it belongs to the land outside.', catches: ['Looks only at the fence right below', 'Never makes one field out of two gaps'] },
    { name: 'A needle of a field', in: { fences: [[-1000000, -1000000, 1000000, 999999], [999999, 1000000, -1000000, -999999], [-1000000, -999999, -1000000, -1000000], [1000000, 999999, 999999, 1000000]], points: [[500000, 500000], [0, -1], [0, 0], [0, 2], [-999999, -999999], [-1000000, 1000000], [1000000, -1000000]] }, breaks: 'Products in 32 bits. The field is almost 3 million long and about 1 wide.' },
    { name: 'Two fences a hair apart', in: { fences: [[-1000000, 900000, 999999, 900001], [-1000000, 900000, 1000000, 900001], [999999, 900001, 1000000, 900001], [-1000000, -900000, 1000000, -899999], [-1000000, -900000, 999999, -899999], [999999, -899999, 1000000, -899999]], points: [[-999999, 900001], [-999999, -899999], [0, 0]] }, breaks: 'Comparing rounded heights. Right behind their common end, two fences are less than a billionth apart, and only the upper one counts.' },
    { name: 'The upper fence comes first', in: { fences: [[-1000000, 900000, 1000000, 900050], [-1000000, 900000, 1000000, 900000], [1000000, 900000, 1000000, 900050], [-1000000, -900050, 1000000, -900050], [-1000000, -900050, 1000000, -900000], [1000000, -900050, 1000000, -900000]], points: [[0, 0], [0, 900010], [999999, 900049], [0, -900040], [999999, -900001], [0, 900026]] }, breaks: 'Sorting fences that begin together by their heights a tiny step further on. There both heights are rounded to the same number.' },
    { name: 'By chance, three hundred fences', size: 300, make: 'random', breaks: 'Fields with many corners. Two gaps that seemed to be different often turn out to be the same field much later.', catches: ['Never makes one field out of two gaps', 'Looks only at the fence right below', 'Takes the fences at an end as they are given'] },
    { name: 'Largest size, shelves from wall to wall', size: 50000, make: 'worst', breaks: 'Comparing each point with all fences. Almost all of them lie below it, and each one is nearer than the one before.', catches: ['look-at-every-fence'] },
    { name: 'Largest size, a net with holes', size: 50000, make: 'random', breaks: 'Comparing each point with all fences, although only a few stand over the same place.', catches: ['look-at-every-fence: python, js, java', 'Never makes one field out of two gaps'], near: ['look-at-every-fence: cpp'] },
    { name: 'Largest size, squares in squares', size: 50000, make: (r, n) => nested(r, n), breaks: 'Comparing each point with all fences. Up to 25,000 of them are on the line at the same time.', catches: ['look-at-every-fence', 'Counts the fences below, odd or even', 'Leaves out the upright fences'] },
    { name: 'Largest size, thousands of islands', size: 50000, make: (r, n) => islands(r, n), breaks: 'Looking for the field around each island by comparing it with all fences.', catches: ['look-at-every-fence: python, js, java'], near: ['look-at-every-fence: cpp'] },
  ],
  random(r, n) {
    if (n) return net(r, n)
    const w = r.int(2, 4), h = r.int(2, 4), z = r.pick([2, 3]), far = r.pick([1, 1, 2]), keep = r.pick([60, 80, 100]), all = [], fences = [], points = []
    for (let x = 0; x <= w; x++) for (let y = 0; y <= h; y++) for (let u = 0; u <= far; u++) for (let v = -far; v <= far; v++) if ((u || v > 0) && x + u <= w && y + v >= 0 && y + v <= h) all.push([x * z, y * z, (x + u) * z, (y + v) * z])
    while (all.length && fences.length < 12) {
      const [f] = all.splice(r.int(0, all.length - 1), 1)
      if (r.int(1, 100) <= keep && fences.every((g) => apart(f, g))) fences.push(f)
    }
    for (let k = r.int(1, 6); k;) { const p = [r.int(-1, w * z + 1), r.int(-1, h * z + 1)]; if (!fences.some((f) => on(f, p))) { points.push(p); k-- } }
    return { fences: fences.map((f) => (r.int(0, 1) ? f : [f[2], f[3], f[0], f[1]])), points }
  },
  worst: (n) => shelves(n),
  approaches: [{ code: { js: `
function sameField(fences, points) {
  // The left end comes first, of an upright fence the lower one.
  const line = fences.map(([a, b, c, d]) => {
    return a < c || (a === c && b < d) ? [a, b, c, d] : [c, d, a, b];
  });
  const events = [];       // x, y, what (0 a fence ends, 1 it begins, 2 a point), lean, number
  line.forEach(([a, b, c, d], i) => {
    const lean = (d - b) / (c - a);      // without end for an upright one
    events.push([a, b, 1, lean, i], [c, d, 0, -lean, i]);
  });
  points.forEach(([x, y], i) => events.push([x, y, 2, 0, i]));
  events.sort((p, q) => p[0] - q[0] || p[1] - q[1] || p[2] - q[2] || p[3] - q[3]);

  const field = [0];                     // which gaps are one field, 0 is the open land
  function find(f) {
    while (field[f] !== f) f = field[f] = field[field[f]];
    return f;
  }

  const order = [], above = [], home = [];                   // fences from bottom to top, gap above each
  for (let k = 0; k < events.length;) {
    const [x, y, what, , i] = events[k];
    const now = (kind) => {
      const e = events[k];
      return e && e[0] === x && e[1] === y && e[2] === kind;
    };
    let low = 0, high = order.length;
    while (low < high) {                 //@ search
      const mid = (low + high) >> 1, [a, b, c, d] = line[order[mid]];                //@ search
      if ((c - a) * (y - b) > (d - b) * (x - a)) low = mid + 1;                      // it lies below
      else high = mid;
    }
    const under = low ? above[order[low - 1]] : 0;           //@ search
    if (what === 2) {
      home[i] = under;                   //@ point
      k++;
      continue;
    }
    let over = under, gone = 0;
    for (; now(0); k++, gone++) over = above[events[k][4]];  //@ end
    const fresh = [];
    for (; now(1); k++) {
      if (fresh.length) {
        above[fresh.at(-1)] = field.length;                  //@ gap
        field.push(field.length);        //@ gap
      }
      fresh.push(events[k][4]);          //@ begin
    }
    order.splice(low, gone, ...fresh);
    if (fresh.length) {
      above[fresh.at(-1)] = over;        //@ begin
    } else {
      const a = find(under), b = find(over);                 //@ join
      field[Math.max(a, b)] = Math.min(a, b);                //@ join
    }
  }

  const first = new Map();
  return home.map((gap, i) => {
    const f = find(gap);                 //@ done
    if (!first.has(f)) first.set(f, i);  //@ done
    return first.get(f);                 //@ done
  });
}
` } }],
}
