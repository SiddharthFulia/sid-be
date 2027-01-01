// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (p) => `(${p[0]}, ${p[1]})`
const round = (corners, look) => { const h = corners.length; return corners.slice(0, h < 3 ? 1 : h).map((c, i) => [c, corners[(i + 1) % h], look]) }
export default {
  level: 'hard',
  sections: ['two-pointers'],
  call: {
    name: 'longestCall',
    takes: { hikers: { type: 'int[][]', label: 'Places of the hikers', min: -30000000, max: 30000000, least: 2, upTo: 50000, wide: 2, most: 9 } },
    gives: 'long',
    valid: ({ hikers }) => (hikers.some((p) => p.length !== 2) ? 'Every place needs exactly two numbers, x and y.' : undefined),
  },
  examples: [
    { in: { hikers: [[4, 1], [8, 6], [5, 4], [1, 3], [9, 2], [6, 3], [3, 7]] }, out: 65, why: 'From (1, 3) to (9, 2) it is 8 to the right and 1 down: 64 + 1. The next longest way, (9, 2) to (3, 7), has 61.' },
    { in: { hikers: [[2, 2], [6, 4], [4, 3], [0, 1]] }, out: 45, why: 'All stand on one line. The two at its ends are 6 and 3 apart: 36 + 9.' },
    { in: { hikers: [[5, 5], [5, 5]] }, out: 0, why: 'Both are at the same place.' },
  ],
  cases: [
    { name: 'Outermost to the sides is not enough', in: { hikers: [[0, 4], [1, 1], [4, 0], [9, 5], [8, 8], [5, 9]] } },
    { name: 'A square', in: { hikers: [[1, 1], [6, 1], [6, 6], [1, 6]] } },
    { name: 'Found only at the last side', in: { hikers: [[3, 5], [6, 9], [8, 0], [8, 7]] } },
    { name: 'Two crowds', in: { hikers: [[0, 0], [1, 1], [0, 1], [9, 8], [8, 9], [9, 9]] } },
    { name: 'Three above each other at the right', in: { hikers: [[0, 0], [9, 1], [9, 8], [9, 4]] } },
    { name: 'Straight up, with equal places', in: { hikers: [[3, 9], [3, 2], [3, 9], [3, 5], [3, 2]] } },
    { name: 'All at one place but one', in: { hikers: [[4, 4], [4, 4], [4, 4], [6, 7]] } },
    { name: 'The largest plain', in: { hikers: [[-30000000, -30000000], [30000000, 29999999], [-29999999, 30000000], [0, 0], [30000000, 30000000]] } },
    { name: 'Eight around a middle', in: { hikers: [[3, 0], [6, 0], [9, 3], [9, 6], [6, 9], [3, 9], [0, 6], [0, 3]] } },
    { name: 'A roof over a long side', in: { hikers: [[0, 0], [9, 0], [9, 2], [6, 4], [2, 4], [0, 3]] } },
  ],
  large: [1000, 50000],
  random(r, n) {
    if (n) return { hikers: r.list(n, () => [r.int(-20000000, 20000000), r.int(-20000000, 20000000)]) }
    if (r.chance(0.1)) { const dx = r.int(0, 2), dy = r.int(0, 2); return { hikers: r.list(r.int(2, 6), () => { const k = r.int(0, 4); return [dx * k, dy * k] }) } }
    return { hikers: r.list(r.int(3, 9), () => [r.int(0, 9), r.int(0, 9)]) }
  },
  worst(n) {
    const h = Math.min(n, 2000)
    return { hikers: range(0, n).map((i) => { const R = i < h ? 29000000 : 250000 * (1 + ((i * 37) % 100)), w = (2 * Math.PI * ((i * 611) % h)) / h; return [Math.round(R * Math.cos(w)), Math.round(R * Math.sin(w))] }) }
  },
  approaches: [{ code: { js: `
function turn(a, b, p) {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
}

function chain(places) {
  const kept = [];
  for (const p of places) {
    while (kept.length > 1 && turn(kept[kept.length - 2], kept[kept.length - 1], p) <= 0) {
      kept.pop();
    }
    kept.push(p);
  }
  return kept.slice(0, -1);
}

function longestCall(hikers) {
  const places = [...hikers].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const lower = chain(places);
  const c = [...lower, ...chain(places.reverse())];   //@ outline
  const h = c.length;
  let best = 0, j = 1;
  for (let i = 0; i < h; i++) {
    const a = c[i], b = c[(i + 1) % h];
    while (turn(a, b, c[(j + 1) % h]) > turn(a, b, c[j])) {
      j = (j + 1) % h;                       //@ grow
    }
    for (const [x, y] of [a, b]) {
      const dx = x - c[j][0], dy = y - c[j][1];
      best = Math.max(best, dx * dx + dy * dy);   //@ measure
    }
  }
  return best;                               //@ end
}
` } }],
}
