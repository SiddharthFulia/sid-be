// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'coveredGrass',
    takes: {
      a: { type: 'int[]', label: 'First blanket', min: -30000000, max: 30000000, least: 4, upTo: 4, most: 4 },
      b: { type: 'int[]', label: 'Second blanket', min: -30000000, max: 30000000, least: 4, upTo: 4, most: 4 },
    },
    gives: 'long',
    valid({ a, b }) {
      for (const [who, p] of [['first', a], ['second', b]]) if (p.length === 4 && (p[0] >= p[2] || p[1] >= p[3])) return `The ${who} blanket needs left below right and bottom below top.`
    },
  },
  examples: [
    { in: { a: [1, 2, 7, 6], b: [5, 0, 10, 4] }, out: 40, why: 'The first covers 6 · 4 = 24 squares, the second 5 · 4 = 20. Four squares lie under both and count once: 44 - 4.' },
    { in: { a: [0, 0, 3, 2], b: [5, 4, 8, 7] }, out: 15, why: 'The blankets lie far apart. Nothing is shared, so it is 6 + 9.' },
    { in: { a: [2, 1, 9, 6], b: [4, 2, 6, 5] }, out: 35, why: 'The second one lies completely on the first and covers no new grass.' },
    { in: { a: [0, 3, 4, 7], b: [4, 1, 9, 5] }, out: 36, why: 'They only touch along the line at 4. A line has no area, so it is 16 + 20.' },
  ],
  cases: [
    { name: 'Exactly on top of each other', in: { a: [3, 1, 8, 5], b: [3, 1, 8, 5] } },
    { name: 'Like a cross', in: { a: [0, 3, 9, 5], b: [3, 0, 5, 8] } },
    { name: 'Only a corner touches', in: { a: [0, 0, 4, 3], b: [4, 3, 6, 8] } },
    { name: 'One above the other, with a gap', in: { a: [1, 0, 7, 2], b: [2, 5, 6, 8] } },
    { name: 'Side by side, with a gap', in: { a: [6, 1, 9, 7], b: [0, 2, 4, 6] } },
    { name: 'The first one lies on the second', in: { a: [3, 3, 5, 6], b: [0, 1, 9, 8] } },
    { name: 'All below zero', in: { a: [-9, -8, -3, -4], b: [-5, -6, -1, -1] } },
    { name: 'All of a large lawn, and half of it', in: { a: [-700, -700, 700, 700], b: [0, -700, 700, 700] } },
    { name: 'In two corners of a large lawn', in: { a: [-700, -700, -1, -1], b: [1, 1, 700, 700] } },
    { name: 'The largest numbers', in: { a: [29999998, 29999998, 30000000, 30000000], b: [29999997, 29999997, 29999999, 29999999] } },
    { name: 'The smallest numbers', in: { a: [-29999999, -29999999, -29999997, -29999997], b: [-30000000, -30000000, -29999998, -29999998] } },
  ],
  large: [1000, 30000000],
  random(r, n) {
    const stretch = () => { const [low, high] = n ? [-n, n] : [0, 9], from = r.int(low, high - 1); return [from, r.int(from + 1, n ? high : Math.min(high, from + 6))] }
    const blanket = () => { const [l, right] = stretch(), [b, t] = stretch(); return [l, b, right, t] }
    return { a: blanket(), b: blanket() }
  },
  worst(n) { const half = Math.ceil(n / 2); return { a: [-n, -n, half, half], b: [-half, -half, n, n] } },
  approaches: [{ code: { js: `
function coveredGrass(a, b) {
  const first = (a[2] - a[0]) * (a[3] - a[1]);     //@ first
  const second = (b[2] - b[0]) * (b[3] - b[1]);    //@ second
  const wide = Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0]));   //@ width
  const high = Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));   //@ height
  const shared = wide * high;                      //@ shared
  return first + second - shared;                  //@ end
}
` } }],
}
