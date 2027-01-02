// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = ([x, y]) => `(${x}, ${y})`.replaceAll('-', '−')
const oval = (r, n, a, b) => range(0, n).map((i) => { const w = ((i + (r ? r.int(0, 50) / 100 : 0)) * 2 * Math.PI) / n; return [Math.round(a * Math.cos(w)), Math.round(b * Math.sin(w))] })
export default {
  level: 'very hard',
  sections: ['two-pointers', 'sorting'],
  call: {
    name: 'largestSail',
    takes: { hooks: { type: 'int[][]', label: 'Places of the hooks', min: -10000000, max: 10000000, least: 4, upTo: 1500, wide: 2, most: 8 } },
    gives: 'long',
    valid({ hooks }) { if (hooks.some((p) => p.length !== 2)) return 'Every hook needs exactly two numbers, x and y.' },
  },
  examples: [
    { in: { hooks: [[7, 6], [1, 0], [9, 5], [9, 3], [1, 2], [5, 1], [1, 5]] }, out: 60, why: 'The sail on (1, 0), (9, 3), (7, 6) and (1, 5) has an area of 30, and no other one is larger.' },
    { in: { hooks: [[0, 0], [8, 2], [4, 1], [3, 7], [4, 3]] }, out: 50, why: 'Three hooks lie at the outside, the other two inside and on an edge. So the best sail is a triangle with an area of 25.' },
    { in: { hooks: [[2, 1], [-1, -1], [8, 5], [2, 1], [5, 3]] }, out: 0, why: 'All hooks lie on one line, and two of them at the same place. No sail has an area.' },
  ],
  hidden: [
    { name: 'All at one place', in: { hooks: [[3, -4], [3, -4], [3, -4], [3, -4]] }, breaks: 'A fence that needs at least two different places. Here it has one, and the answer is 0.' },
    { name: 'One between the other three', in: { hooks: [[0, 0], [6, 1], [3, 2], [2, 5]] }, breaks: 'Waiting for four hooks at the outside. There are only three, and the sail is a triangle: 28.', catches: ['Wants four hooks at the outside'] },
    { name: 'Nine in a grid', in: { hooks: [[1, 1], [0, 0], [2, 1], [1, 0], [0, 2], [2, 2], [0, 1], [2, 0], [1, 2]] }, breaks: 'Hooks on the edges of the fence. Three stand in a row on each side, and the best four are the corners: 8.' },
    { name: 'The longest diagonal is not in it', in: { hooks: [[0, 3], [9, 4], [4, 7], [7, 7], [3, 0], [8, 1]] }, breaks: 'Putting the sail on the two hooks that are farthest apart. That gives less than the best one.', catches: ['Starts with the two hooks farthest apart'] },
    { name: 'Seven on something round', in: { hooks: [[-5, 0], [-4, -3], [0, -5], [4, -3], [5, 0], [3, 4], [-3, 4]] }, breaks: 'Choosing three hooks first and then a fourth one. The best triangle with the best addition stays behind the best sail.', catches: ['Adds a hook to the largest triangle'] },
    { name: 'More hooks on one side', in: { hooks: [[5, -3], [0, -5], [-4, 5], [2, -2], [-2, 5], [-4, -4], [-4, 0], [3, -4]] }, breaks: 'Trying only diagonals with equally many hooks on both sides. That gives 94, but the best one cuts the fence unevenly.', catches: ['Tries only diagonals that halve the fence'] },
    { name: 'The corners of the largest wall', in: { hooks: [[10000000, 10000000], [-10000000, 10000000], [-10000000, -10000000], [10000000, -10000000], [0, 0]] }, breaks: 'Areas in 32 bits. Twice the area is 800 trillion here.', catches: ['Keeps the area in 32 bits'] },
    { name: 'Sixty, most of them on the right', size: 60, make: (r, n) => ({ hooks: r.shuffle(range(0, n).map((i) => { const w = (2 * Math.PI * i * i) / (n * n); return [Math.round(90000 * Math.cos(w)), Math.round(50000 * Math.sin(w))] })) }), breaks: 'Every shortcut to the best four. All hooks are at the outside, but they stand close together on one side.', catches: ['Starts with the two hooks farthest apart', 'Adds a hook to the largest triangle', 'Tries only diagonals that halve the fence'] },
    { name: 'Two hundred, slanted and narrow', size: 200, make: (r, n) => ({ hooks: r.shuffle(range(0, n).map((i) => { const w = 2 * Math.PI * (i / n) ** 1.5, x = Math.round(60000 * Math.cos(w)), y = Math.round(9000 * Math.sin(w)); return [x - 2 * y, x + 3 * y] })) }), breaks: 'Taking the outermost hook in each of the four directions. In a slanted cloud these four are close to two corners.', catches: ['Takes the outermost hook in each direction', 'Starts with the two hooks farthest apart', 'Tries only diagonals that halve the fence'] },
    { name: 'Largest size, all at the outside', size: 1500, make: (r, n) => ({ hooks: r.shuffle(oval(r, n, 10000000, 7000000)) }), breaks: 'Looking at all hooks for each diagonal, 1.7 billion looks. Every hook is a corner of the fence here.', catches: ['every-diagonal: python', 'Starts with the two hooks farthest apart'], near: ['every-diagonal: js, java, cpp'] },
    { name: 'Largest size, three at the outside', size: 1500, make: (r, n) => ({ hooks: r.shuffle([[-10000000, -9999000], [9999999, -10000000], [1234567, 10000000], ...range(3, n).map(() => [r.int(-2000000, 3000000), r.int(-9000000, 0)])]) }), want: () => 399991214568000, breaks: 'A fence with three corners only, and everything else inside. The best sail is the triangle.', catches: ['every-diagonal: python', 'Wants four hooks at the outside'], near: ['every-diagonal: js, java, cpp'] },
    { name: 'Largest size, all on one line', size: 1500, make: (r, n) => ({ hooks: r.shuffle(range(0, n).map((i) => [13000 * i - 9750000, 9000000 - 12000 * i])) }), want: () => 0, breaks: 'A fence without any area. It has two corners, and no helper finds a place.', catches: ['every-diagonal: python'], near: ['every-diagonal: js, java, cpp'] },
    { name: 'Largest size, by chance', size: 1500, make: 'random', breaks: 'Hooks inside that only cost time. About twenty of them lie on the fence.', catches: ['every-diagonal: python'], near: ['every-diagonal: js, java, cpp'] },
  ],
  random(r, n) {
    if (n) return { hooks: range(0, n).map(() => [r.int(-10000000, 10000000), r.int(-10000000, 10000000)]) }
    const k = r.int(4, 8), high = r.chance(0.2) ? 3 : 9, hooks = range(0, k).map(() => [r.int(0, high), r.int(0, high)])
    if (r.chance(0.15)) hooks.forEach((p) => { p[1] = 2 * p[0] + 1 })
    return { hooks }
  },
  worst: (n) => ({ hooks: oval(null, n, 9000000, 8000000) }),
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

function largestSail(hooks) {
  const sorted = [...hooks].sort((a, b) => a[0] - b[0] || a[1] - b[1]);       //@ sort
  const ring = [...half(sorted), ...half([...sorted].reverse())];             //@ fence
  const h = ring.length, p = [...ring, ...ring, ...ring];  // so that no helper has to jump
  // Above 0: the edge from corner q on leads to the left, seen along the diagonal
  const lead = (dx, dy, q) => dx * (p[q + 1][1] - p[q][1]) - dy * (p[q + 1][0] - p[q][0]);
  let best = 0;
  for (let i = 0; i < h; i++) {
    let k = i + 1, l = i + 1;
    for (let j = i + 2; j < h; j++) {                        //@ end
      const dx = p[j][0] - p[i][0], dy = p[j][1] - p[i][1];  //@ end
      while (lead(dx, dy, k) < 0) k++;                       //@ right
      l = Math.max(l, j + 1);
      while (lead(dx, dy, l) > 0) l++;                       //@ left
      const sail = dx * (p[l][1] - p[k][1]) - dy * (p[l][0] - p[k][0]);
      if (sail > best) {
        best = sail;                                         //@ best
      }
    }
  }
  return best;                                               //@ done
}
` } }],
}
