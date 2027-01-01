// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'postersOverlap',
    takes: {
      a: { type: 'int[]', label: 'First poster', min: -1000000000, max: 1000000000, least: 4, upTo: 4, most: 4 },
      b: { type: 'int[]', label: 'Second poster', min: -1000000000, max: 1000000000, least: 4, upTo: 4, most: 4 },
    },
    gives: 'bool',
    valid({ a, b }) {
      for (const [who, p] of [['first', a], ['second', b]]) if (p.length === 4 && (p[0] >= p[2] || p[1] >= p[3])) return `The ${who} poster needs left below right and bottom below top.`
    },
  },
  examples: [
    { in: { a: [1, 1, 6, 5], b: [4, 3, 9, 7] }, out: true, why: 'Both cover the part from 4 to 6 across and from 3 to 5 upwards.' },
    { in: { a: [0, 3, 9, 5], b: [3, 0, 5, 8] }, out: true, why: 'The posters lie like a cross. They share the middle, although no corner of one lies in the other.' },
    { in: { a: [0, 0, 4, 4], b: [4, 1, 7, 6] }, out: false, why: 'The right edge of the first touches the left edge of the second at 4. Nothing is hidden.' },
    { in: { a: [1, 1, 8, 3], b: [2, 5, 6, 8] }, out: false, why: 'Seen from above they are in line, but one hangs 2 higher than the other ends.' },
  ],
  cases: [
    { name: 'The same place', in: { a: [2, 2, 5, 6], b: [2, 2, 5, 6] } },
    { name: 'One inside the other', in: { a: [3, 3, 5, 4], b: [0, 0, 9, 9] } },
    { name: 'Only a corner touches', in: { a: [0, 0, 3, 3], b: [3, 3, 6, 6] } },
    { name: 'One on top of the other, touching', in: { a: [1, 4, 6, 7], b: [2, 0, 8, 4] } },
    { name: 'A strip of 1 centimetre', in: { a: [0, 0, 5, 5], b: [4, 1, 9, 3] } },
    { name: 'Second one far to the left', in: { a: [6, 0, 9, 9], b: [-7, 2, -1, 4] } },
    { name: 'Below zero', in: { a: [-8, -9, -2, -3], b: [-4, -5, 3, 2] } },
    { name: 'The same height, a gap between', in: { a: [0, 0, 2, 9], b: [5, 0, 8, 9] } },
    { name: 'The ends of the wall', in: { a: [999999990, 999999990, 1000000000, 1000000000], b: [-1000000000, -1000000000, 999999991, 999999991] } },
  ],
  large: [1000, 1000000, 1000000000],
  random(r, n) {
    const stretch = () => { if (n) { const from = r.int(-n, n - 1); return [from, r.int(from + 1, n)] } const from = r.int(0, 7); return [from, r.int(from + 1, Math.min(9, from + 6))] }
    const poster = () => { const [l, right] = stretch(), [b, t] = stretch(); return [l, b, right, t] }
    return { a: poster(), b: poster() }
  },
  worst: (n) => ({ a: [-n, -n, 0, 0], b: [0, 0, n, n] }),
  approaches: [{ code: { js: `
function postersOverlap(a, b) {
  const left = Math.max(a[0], b[0]);   //@ left
  const right = Math.min(a[2], b[2]);  //@ right
  const bottom = Math.max(a[1], b[1]); //@ bottom
  const top = Math.min(a[3], b[3]);    //@ top
  return left < right && bottom < top; //@ end
}
` } }],
}
