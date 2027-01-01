// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (p) => `(${p[0]}, ${p[1]})`
export default {
  level: 'easy',
  call: {
    name: 'inOneRow',
    takes: {
      stakes: { type: 'int[][]', label: 'Places of the stakes', min: -30000000, max: 30000000, least: 1, upTo: 100000, most: 7 },
    },
    gives: 'bool',
    valid: ({ stakes }) => (stakes.some((p) => p.length !== 2) ? 'Every place needs exactly two numbers, x and y.' : undefined),
  },
  examples: [
    { in: { stakes: [[1, 1], [7, 4], [3, 2], [9, 5], [5, 3], [11, 7]] }, out: false, why: 'The first five stand in a row that rises by 1 on every 2. At 11 it is 6 high, but the last stake stands at 7.' },
    { in: { stakes: [[2, 3], [2, 3], [5, 1], [4, 6]] }, out: false, why: 'The place (2, 3) is noted twice. The three different places make a triangle.' },
    { in: { stakes: [[4, 3], [4, 1], [4, 7], [4, 3]] }, out: true, why: 'All stand at x = 4, so the string runs straight up.' },
    { in: { stakes: [[8, 2], [1, 5]] }, out: true, why: 'Through two places there is always a line.' },
  ],
  cases: [
    { name: 'A single stake', in: { stakes: [[5, 5]] } },
    { name: 'One place, noted four times', in: { stakes: [[3, 3], [3, 3], [3, 3], [3, 3]] } },
    { name: 'The same place twice in the middle', in: { stakes: [[0, 0], [2, 2], [2, 2], [3, 7]] } },
    { name: 'Two bends, both at a doubled place', in: { stakes: [[1, 0], [4, 0], [4, 0], [4, 5], [4, 5], [9, 5]] } },
    { name: 'The first place three times', in: { stakes: [[1, 1], [1, 1], [1, 1], [2, 3], [4, 1]] } },
    { name: 'Straight up, back at the first place', in: { stakes: [[5, 1], [5, 9], [5, 1], [5, 4]] } },
    { name: 'Falling, not in order', in: { stakes: [[6, -4], [0, 0], [-3, 2], [3, -2], [9, -6]] } },
    { name: 'Straight up, then one beside', in: { stakes: [[5, 0], [5, 3], [5, 3], [9, 4]] } },
    { name: 'Twice the area is 4,294,967,296', in: { stakes: [[0, 0], [65536, 0], [5, 65536]] } },
    { name: 'One step beside a very long row', in: { stakes: [[-30000000, -30000000], [30000000, 29999999], [0, 0]] } },
  ],
  large: [1000, 100000],
  random(r, n) {
    const top = n ? 30000000 : 9, a = [r.int(n ? -1000 : 0, n ? 1000 : 6), r.int(n ? -1000 : 0, n ? 1000 : 6)]
    let d = [0, 0]
    while (!d[0] && !d[1]) d = [r.int(n ? -99 : -3, n ? 99 : 3), r.int(n ? -99 : -2, n ? 99 : 2)]
    const stakes = r.list(n || r.int(1, 6), () => { for (;;) { const k = n ? r.int(-200000, 200000) : r.int(-6, 6), p = [a[0] + d[0] * k, a[1] + d[1] * k]; if (p.every((v) => (n || v >= 0) && Math.abs(v) <= top)) return p } })
    if (n ? n > 5000 : r.chance(0.5)) { const i = r.int(0, stakes.length - 1); stakes[i] = [stakes[i][0], stakes[i][1] + 1] }
    if (!n && r.chance(0.3)) stakes.unshift([...stakes[0]])
    return { stakes }
  },
  worst: (n) => ({ stakes: range(0, n).map((i) => [-30000000 + i * 540, 30000000 - i * 300]) }),
  approaches: [{ code: { js: `
function inOneRow(stakes) {
  const a = stakes[0];                 //@ begin
  let b = a;
  for (const p of stakes) {
    if (b[0] === a[0] && b[1] === a[1]) b = p;   //@ second
    const dx = b[0] - a[0], dy = b[1] - a[1];
    if (dx * (p[1] - a[1]) !== dy * (p[0] - a[0])) {   //@ turn
      return false;                    //@ bent
    }
  }
  return true;                         //@ end
}
` } }],
}
