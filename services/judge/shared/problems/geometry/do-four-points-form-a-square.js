// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const name = (p) => `(${p[0]}, ${p[1]})`
export default {
  level: 'easy',
  call: {
    name: 'isSquare',
    takes: { stakes: { type: 'int[][]', label: 'Places of the stakes', min: -30000000, max: 30000000, least: 4, upTo: 4, wide: 2, most: 4 } },
    gives: 'bool',
    valid({ stakes }) { if (stakes.some((p) => p.length !== 2)) return 'Every stake needs exactly two numbers, x and y.' },
  },
  examples: [
    { in: { stakes: [[2, 1], [5, 8], [7, 3], [0, 6]] }, out: true, why: 'A slanted square. Around it goes (2, 1), (7, 3), (5, 8), (0, 6), not in the order of the list.' },
    { in: { stakes: [[4, 0], [8, 3], [4, 6], [0, 3]] }, out: false, why: 'All four sides are 5 long, but the corners are not right angles. This is a rhombus.' },
    { in: { stakes: [[1, 1], [7, 1], [7, 5], [1, 5]] }, out: false, why: 'All corners are right angles, but the sides are 6 and 4 long.' },
    { in: { stakes: [[2, 3], [6, 3], [2, 3], [6, 3]] }, out: false, why: 'Two stakes are in each hole. That makes a line and no square.' },
  ],
  cases: [
    { name: 'Upright, and in order around it', in: { stakes: [[0, 0], [4, 0], [4, 4], [0, 4]] } },
    { name: 'On its tip, all below zero', in: { stakes: [[-5, -1], [-5, -9], [-1, -5], [-9, -5]] } },
    { name: 'All four in one hole', in: { stakes: [[5, 5], [5, 5], [5, 5], [5, 5]] } },
    { name: 'Three in one hole', in: { stakes: [[3, 3], [3, 3], [7, 3], [3, 3]] } },
    { name: 'A kite with equal diagonals', in: { stakes: [[0, 3], [2, 0], [6, 3], [2, 6]] } },
    { name: 'Two and two in a hole, at a slant', in: { stakes: [[1, 2], [6, 7], [6, 7], [1, 2]] } },
    { name: 'Pushed over to one side', in: { stakes: [[0, 0], [8, 8], [7, 1], [1, 7]] } },
    { name: 'The largest square there is', in: { stakes: [[-30000000, -30000000], [30000000, 30000000], [30000000, -30000000], [-30000000, 30000000]] } },
    { name: 'As large, but one stake is off by 1', in: { stakes: [[-30000000, -30000000], [30000000, 30000000], [30000000, -30000000], [-30000000, 29999999]] } },
    { name: 'A narrow strip, very long', in: { stakes: [[0, 0], [256, 0], [256, 8388864], [0, 8388864]] } },
  ],
  large: [1000, 30000000],
  random(r, n) {
    const top = n ?? 9, low = n ? -n : 0, most = n ?? 6
    for (;;) {
      const at = () => [r.int(low, top), r.int(low, top)]
      const p = at(), a = r.int(-most, most), b = r.int(-most, most), kind = r.int(0, 10)
      // The second side: turned by 90 degrees, only equally long, or only at a right angle
      const [c, d] = kind < 5 ? [-b, a] : kind === 5 ? [b, a] : kind === 10 ? [-a, b] : kind === 6 ? [-2 * b, 2 * a] : [-b, a]
      const stakes = [p, [p[0] + a, p[1] + b], [p[0] + a + c, p[1] + b + d], [p[0] + c, p[1] + d]]
      if (kind === 7) stakes[2][r.int(0, 1)] += r.pick([-1, 1])
      if (kind === 8) stakes[3] = at()
      if (kind === 9) { stakes[1] = [...stakes[0]]; if (r.chance(0.5)) stakes[2] = [...stakes[3]] }
      if (stakes.every((s) => s.every((v) => v >= low && v <= top))) return { stakes: r.shuffle(stakes) }
    }
  },
  worst: (n) => ({ stakes: [[-n, -n], [n, n], [n - 1, 1 - n], [1 - n, n - 1]] }),
  approaches: [{ code: { js: `
function isSquare(stakes) {
  const far = [];
  for (let i = 0; i < 4; i++) {
    for (let j = i + 1; j < 4; j++) {
      const dx = stakes[i][0] - stakes[j][0], dy = stakes[i][1] - stakes[j][1];
      far.push(dx * dx + dy * dy);           //@ measure
    }
  }
  far.sort((a, b) => a - b);
  if (far[0] === 0 || far[0] !== far[3]) return false;   //@ sides
  return far[4] === 2 * far[0] && far[5] === far[4];     //@ diagonals
}
` } }],
}
