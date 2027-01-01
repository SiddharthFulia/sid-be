// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (p) => `(${p[0]}, ${p[1]})`
const from = (c, p) => [p[0] - c[0], p[1] - c[1]]
export default {
  level: 'medium',
  sections: ['sorting'],
  call: {
    name: 'radarOrder',
    takes: {
      centre: { type: 'int[]', label: 'Centre of the radar', min: -10000, max: 10000, least: 2, upTo: 2, most: 2 },
      ships: { type: 'int[][]', label: 'Places of the ships', min: -10000, max: 10000, least: 1, upTo: 20000, wide: 2, most: 7 },
    },
    gives: 'int[][]',
    valid({ centre, ships }) {
      if (ships.some((p) => p.length !== 2)) return 'Every ship needs exactly two numbers, x and y.'
      if (ships.some((p) => p[0] === centre[0] && p[1] === centre[1])) return 'No ship may be in the centre, because it would have no direction.'
    },
  },
  examples: [
    { in: { centre: [5, 5], ships: [[9, 7], [2, 8], [8, 2], [7, 6], [1, 3], [5, 8]] }, out: [[5, 8], [7, 6], [9, 7], [8, 2], [1, 3], [2, 8]], why: 'The ship at (5, 8) is at twelve o’clock. (7, 6) and (9, 7) lie in one direction, and (7, 6) is nearer.' },
    { in: { centre: [0, 0], ships: [[0, -3], [0, 5], [4, 0], [-2, 0]] }, out: [[0, 5], [4, 0], [0, -3], [-2, 0]], why: 'Twelve, three, six and nine o’clock.' },
    { in: { centre: [4, 4], ships: [[3, 9], [5, 9]] }, out: [[5, 9], [3, 9]], why: 'Both are close to twelve. The hand has just passed (3, 9) when it starts, so it meets this ship last.' },
  ],
  cases: [
    { name: 'A single ship', in: { centre: [3, 3], ships: [[1, 1]] } },
    { name: 'Straight up and straight down', in: { centre: [4, 4], ships: [[4, 3], [4, 9], [4, 0], [4, 6]] } },
    { name: 'Only one direction', in: { centre: [0, 0], ships: [[6, 3], [2, 1], [8, 4], [4, 2]] } },
    { name: 'Two opposite directions', in: { centre: [5, 5], ships: [[8, 6], [2, 4], [-1, 3], [11, 7]] } },
    { name: 'Eight directions of a compass', in: { centre: [0, 0], ships: [[-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1]] } },
    { name: 'Just before and just after twelve', in: { centre: [0, 0], ships: [[-1, 10000], [1, 10000], [0, 10000]] } },
    { name: 'Just before and just after six', in: { centre: [2, 9], ships: [[1, 0], [2, 1], [3, 0], [2, 7]] } },
    { name: 'Two directions that hardly differ', in: { centre: [-10000, -10000], ships: [[9999, 9998], [10000, 9999], [9998, 9997]] } },
    { name: 'Two ships at the same place', in: { centre: [1, 1], ships: [[4, 0], [0, 3], [4, 0], [1, 5]] } },
    { name: 'The centre in the far corner', in: { centre: [10000, 10000], ships: [[9999, 10000], [10000, 9999]] } },
  ],
  large: [1000, 20000],
  random(r, n) {
    const top = n ? 10000 : 9, centre = n ? [r.int(-50, 50), r.int(-50, 50)] : [r.int(3, 6), r.int(3, 6)]
    const one = () => { for (;;) { const p = [r.int(n ? -top : 0, top), r.int(n ? -top : 0, top)]; if (p[0] !== centre[0] || p[1] !== centre[1]) return p } }
    const ships = r.list(n || r.int(2, 7), one)
    // Some ships move into the direction of another one, or straight up or down
    return { centre, ships: ships.map((p) => {
      if (r.chance(0.7)) return p
      if (r.chance(0.4)) return [centre[0], centre[1] + (r.chance(0.5) ? 1 : -1) * r.int(1, 3)]
      const q = r.pick(ships), k = r.pick([-1, 2, 3]), moved = [centre[0] + (q[0] - centre[0]) * k, centre[1] + (q[1] - centre[1]) * k]
      return moved.every((v) => Math.abs(v) <= top && (n || v >= 0)) ? moved : p
    }) }
  },
  worst: (n) => ({ centre: [0, 0], ships: range(0, n).map((i) => [((i * 7919) % 20001) - 10000, ((i * 4099) % 19997) - 9998 || 1]) }),
  approaches: [{ code: { js: `
function radarOrder(centre, ships) {
  const [cx, cy] = centre;
  const half = (x, y) => (x > 0 || (x === 0 && y > 0) ? 0 : 1);
  const order = [...ships];
  order.sort((p, q) => {                     //@ sort
    const ax = p[0] - cx, ay = p[1] - cy, bx = q[0] - cx, by = q[1] - cy;
    const side = half(ax, ay) - half(bx, by);
    if (side !== 0) return side;             //@ half
    const turn = ax * by - ay * bx;          //@ turn
    if (turn !== 0) return turn;
    return ax * ax + ay * ay - bx * bx - by * by;   //@ near
  });
  return order;                              //@ end
}
` } }],
}
