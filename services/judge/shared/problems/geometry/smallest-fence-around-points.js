// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (p) => `(${p[0]}, ${p[1]})`
export default {
  level: 'medium',
  call: {
    name: 'ropeCorners',
    takes: { points: { type: 'int[][]', label: 'Places of the trees', min: -10000000, max: 10000000, least: 1, upTo: 50000, wide: 2, most: 12 } },
    gives: 'int[][]',
    valid({ points }) { if (points.some((p) => p.length !== 2)) return 'Each tree needs exactly two numbers, x and y.' },
  },
  examples: [
    { in: { points: [[4, 4], [2, 6], [6, 0], [10, 3], [5, 6], [0, 2], [8, 6], [7, 3], [2, 0]] }, out: [[0, 2], [2, 0], [6, 0], [10, 3], [8, 6], [2, 6]], why: '(4, 4) and (7, 3) are inside. (5, 6) touches the rope, but the rope does not bend there.' },
    { in: { points: [[0, 3], [3, 3], [0, 0], [3, 0], [3, 3]] }, out: [[0, 0], [3, 0], [3, 3], [0, 3]], why: 'Two trees are furthest left, (0, 3) and (0, 0). The lower one comes first. (3, 3) is noted twice but is one corner.' },
    { in: { points: [[3, 3], [1, 1], [5, 5], [2, 2]] }, out: [[1, 1], [5, 5]], why: 'All trees are on one line. The rope goes from one end to the other and back.' },
    { in: { points: [[4, 1], [4, 1]] }, out: [[4, 1]], why: 'Both trees are at the same place, so there is only one corner.' },
  ],
  cases: [
    { name: 'A single tree', in: { points: [[7, -2]] } },
    { name: 'Two trees, one above the other', in: { points: [[3, 8], [3, 1]] } },
    { name: 'An upright line', in: { points: [[2, 5], [2, 9], [2, 1], [2, 7]] } },
    { name: 'Trees along all four sides', in: { points: [[0, 0], [2, 0], [4, 0], [4, 2], [4, 4], [2, 4], [0, 4], [0, 2], [2, 2]] } },
    { name: 'Places below zero, some noted twice', in: { points: [[-5, -1], [0, 3], [-5, -1], [2, -6], [0, 3], [-1, -1], [2, -6]] } },
    { name: 'Two on the left and two on the right', in: { points: [[9, 10], [1, 8], [9, 2], [1, 3], [5, 6]] } },
    { name: 'One tree a little outside the line', in: { points: [[0, 0], [10, 1], [20, 2], [30, 4], [40, 4]] } },
    { name: 'A wide meadow', in: { points: [[-10000000, -10000000], [9000000, -9500000], [1000000, 2000000], [10000000, 10000000], [-8000000, 9000000], [-3000000, -4000000]] } },
    { name: 'The corners of the largest meadow', in: { points: [[10000000, 10000000], [-10000000, 10000000], [9999999, 9999999], [-10000000, -10000000], [10000000, -10000000], [0, 9999999]] } },
  ],
  large: [500, 50000],
  random(r, n) {
    if (n) return { points: r.list(n, () => [r.int(-10000000, 10000000), r.int(-10000000, 10000000)]) }
    if (r.chance(0.15)) { const dx = r.int(0, 3), dy = r.int(-3, 3); return { points: r.list(r.int(2, 6), () => { const k = r.int(0, 4); return [dx * k, dy * k] }) } }
    return { points: r.list(r.int(3, 11), () => [r.int(-7, 12), r.int(-4, 7)]) }
  },
  worst(n) {
    const h = Math.min(n, 500)
    return { points: range(0, n).map((i) => { const R = i < h ? 9999999 : 90000 * (1 + (i * 37) % 100), w = (-2 * Math.PI * i) / h; return [Math.round(R * Math.cos(w)), Math.round(R * Math.sin(w))] }) }
  },
  approaches: [{ code: { js: `
function turn(a, b, p) {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
}

function chain(places) {
  const kept = [];
  for (const p of places) {
    while (kept.length > 1 && turn(kept[kept.length - 2], kept[kept.length - 1], p) <= 0) {   //@ drop
      kept.pop();                                //@ drop
    }
    kept.push(p);                                //@ add
  }
  kept.pop();                                    //@ part join
  return kept;
}

function ropeCorners(points) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);   //@ sort
  const places = [];
  for (const p of sorted) {
    const last = places[places.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) places.push(p);
  }
  if (places.length === 1) return places;
  return [...chain(places), ...chain(places.reverse())];   //@ part join
}
` } }],
}
