// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const turn = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) || 0
const name = (p) => `(${p[0]}, ${p[1]})`
const between = (a, b, v) => (v - a) * (v - b) <= 0
const onSide = (a, b, p) => turn(a, b, p) === 0 && between(a[0], b[0], p[0]) && between(a[1], b[1], p[1])
function meet(a, b, c, d) {
  const [s, t, u, v] = [turn(a, b, c), turn(a, b, d), turn(c, d, a), turn(c, d, b)].map(Math.sign)
  return (s !== t && u !== v) || onSide(a, b, c) || onSide(a, b, d) || onSide(c, d, a) || onSide(c, d, b)
}
function tangled(q) {
  const n = q.length
  for (let i = 0; i < n; i++) {
    const a = q[i], b = q[(i + 1) % n], c = q[(i + 2) % n]
    if ((a[0] === b[0] && a[1] === b[1]) || onSide(a, b, c) || onSide(b, c, a)) return true
    for (let j = i + 2; j < n; j++) if ((j + 1) % n !== i && meet(a, b, q[j], q[(j + 1) % n])) return true
  }
  return false
}
const star = (n, far) => range(0, n).map((i) => { const w = (2 * Math.PI * i) / n, d = far(i); return [Math.round(Math.cos(w) * d), Math.round(Math.sin(w) * d)] })
export default {
  level: 'medium',
  call: {
    name: 'insideFence',
    takes: {
      corners: { type: 'int[][]', label: 'Corners of the fence', min: -10000000, max: 10000000, least: 3, upTo: 100000, wide: 2, most: 10 },
      animals: { type: 'int[][]', label: 'Places of the hedgehogs', min: -10000000, max: 10000000, least: 1, upTo: 5, wide: 2, most: 3 },
    },
    gives: 'int[]',
    valid({ corners, animals }) {
      if ([...corners, ...animals].some((p) => p.length !== 2)) return 'Every place needs exactly two numbers, x and y.'
      if (corners.length <= 60 && tangled(corners)) return 'The pieces of the fence must not cross or touch each other. Name the corners in the order in which you walk past them.'
    },
  },
  examples: [
    { in: { corners: [[0, 0], [9, 0], [9, 7], [6, 3], [3, 7], [0, 4]], animals: [[2, 3], [6, 5], [4, 0]] }, out: [1, -1, 0], why: 'The second one sits in the dent between (3, 7) and (9, 7). That is outside, although there is fence on both sides of it.' },
    { in: { corners: [[4, 0], [8, 4], [4, 8], [0, 4]], animals: [[2, 4], [7, 2]] }, out: [1, -1], why: 'Straight to the right of (2, 4) there is a corner of the fence, not a side.' },
    { in: { corners: [[1, 1], [1, 6], [4, 6], [4, 4], [7, 4], [7, 1]], animals: [[1, 1], [2, 4], [6, 5]] }, out: [0, 1, -1], why: 'This walk goes with the clock. A corner counts as fence, and (6, 5) lies in the missing part of the L.' },
  ],
  cases: [
    { name: 'A triangle, three answers', in: { corners: [[0, 0], [8, 0], [0, 8]], animals: [[2, 2], [4, 4], [5, 5]] } },
    { name: 'Level with sides that lie flat', in: { corners: [[0, 0], [3, 0], [3, 3], [6, 3], [6, 0], [9, 0], [9, 6], [0, 6]], animals: [[1, 3], [1, 0], [4, 1]] } },
    { name: 'On the line of a side, but beyond it', in: { corners: [[2, 1], [6, 1], [6, 5], [2, 5]], animals: [[8, 1], [0, 5], [6, 8]] } },
    { name: 'Level with the highest and lowest corner', in: { corners: [[4, 1], [7, 4], [4, 7], [1, 4]], animals: [[2, 7], [2, 1], [0, 4]] } },
    { name: 'Between the teeth of a comb', in: { corners: [[0, 0], [9, 0], [8, 7], [6, 2], [5, 7], [3, 2], [1, 7]], animals: [[3, 4], [1, 5], [3, 1]] } },
    { name: 'In the middle of a spiral', in: { corners: [[0, 0], [8, 0], [8, 8], [2, 8], [2, 3], [4, 3], [4, 6], [6, 6], [6, 2], [0, 2]], animals: [[5, 4], [3, 5], [1, 4]] } },
    { name: 'The largest garden', in: { corners: [[-10000000, -10000000], [10000000, -10000000], [10000000, 10000000]], animals: [[1, 0], [0, 0], [0, 1]] } },
    { name: 'One step beside a long slanted side', in: { corners: [[-10000000, -9999999], [10000000, 9999998], [10000000, 10000000], [-10000000, 10000000]], animals: [[0, 0], [0, -1], [9999999, 9999997]] } },
    { name: 'All of them on corners', in: { corners: [[0, 0], [6, 2], [3, 3], [2, 6]], animals: [[2, 6], [3, 3], [0, 0]] } },
    { name: 'As far away as it can be', in: { corners: [[0, 0], [4, 0], [4, 4], [0, 4]], animals: [[-10000000, 10000000]] } },
  ],
  large: [1000, 100000],
  random(r, n) {
    let corners, animals
    if (n) {
      corners = star(n, () => r.int(3000000, 9900000))
      const i = r.int(0, n - 1), level = corners[r.int(0, n - 1)][1]
      animals = r.shuffle([corners[i], [r.int(-3000000, 3000000), level], [r.int(-9000000, 9000000), r.int(-9000000, 9000000)], [r.int(-2000000, 2000000), r.int(-2000000, 2000000)], [r.int(-10000000, 10000000), level]])
    } else {
      do {
        const at = [r.int(2, 6), r.int(2, 6)], seen = []
        for (const p of r.list(r.int(4, 10), () => [r.int(0, 9), r.int(0, 9)])) {
          const w = Math.atan2(p[1] - at[1], p[0] - at[0])
          if ((p[0] !== at[0] || p[1] !== at[1]) && !seen.some((s) => Math.abs(s[0] - w) < 1e-9)) seen.push([w, p])
        }
        corners = seen.sort((a, b) => a[0] - b[0]).map((s) => s[1])
      } while (corners.length < 3 || tangled(corners))
      const start = r.int(0, corners.length - 1)
      corners = [...corners.slice(start), ...corners.slice(0, start)]
      animals = r.list(r.int(1, 3), () => (r.chance(0.15) ? r.pick(corners) : [r.int(0, 9), r.chance(0.4) ? r.pick(corners)[1] : r.int(0, 9)]))
    }
    return { corners: r.chance(0.5) ? corners : corners.reverse(), animals }
  },
  worst: (n) => ({ corners: star(n, (i) => 3000000 + ((i * 7919) % 6900000)), animals: [[1, 1]] }),
  approaches: [{ code: { js: `
function insideFence(corners, animals) {
  return animals.map(([px, py]) => {
    let inside = false;                      //@ start
    let [ax, ay] = corners[corners.length - 1];
    for (const [bx, by] of corners) {
      const turn = (bx - ax) * (py - ay) - (by - ay) * (px - ax);
      if (turn === 0 && (px - ax) * (px - bx) <= 0 && (py - ay) * (py - by) <= 0) {
        return 0;                            //@ edge
      }
      if ((ay > py) !== (by > py) && (turn > 0) === (by > ay)) {   //@ cross
        inside = !inside;                    //@ flip
      }
      ax = bx;
      ay = by;
    }
    return inside ? 1 : -1;                  //@ end
  });
}
` } }],
}
