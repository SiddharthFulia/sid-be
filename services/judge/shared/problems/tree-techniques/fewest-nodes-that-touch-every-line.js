// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['greedy'],
  call: {
    name: 'fewestBoxes',
    takes: { up: { type: 'int[]', label: 'Uphill from each crossing', min: -1, max: 19999, least: 1, upTo: 20000, most: 9 } },
    gives: 'int',
    valid({ up }) {
      if (up[0] !== -1) return 'Crossing 0 is the highest one, so its entry is -1.'
      const odd = up.findIndex((p, i) => i && (p < 0 || p >= i))
      return odd > 0 ? `From crossing ${odd} the street has to lead to a smaller number, from 0 to ${odd - 1}.` : undefined
    },
  },
  examples: [
    { in: { up: [-1, 0, 0, 1, 1, 2, 4, 4, 4] }, out: 3, why: 'Boxes at 1, 2 and 4. The one at 4 serves its streets to 1, 6, 7 and 8, the one at 1 those to 0 and 3, the one at 2 those to 0 and 5.' },
    { in: { up: [-1, 0, 1, 2, 3] }, out: 2, why: 'Four streets in a row. Boxes at 1 and 3 have one end of each street.' },
    { in: { up: [-1, 0, 0, 0] }, out: 1, why: 'All three streets end at crossing 0, so one box there is enough.' },
  ],
  cases: [
    { name: 'No street at all', in: { up: [-1] } },
    { name: 'A single street', in: { up: [-1, 0] } },
    { name: 'Two streets in a row', in: { up: [-1, 0, 1] } },
    { name: 'Six streets in a row', in: { up: range(-1, 6) } },
    { name: 'Crossing 0 is a dead end too', in: { up: [-1, 0, 1, 1, 1] } },
    { name: 'A side street at every crossing', in: { up: [-1, 0, 1, 2, 0, 1, 2, 3] } },
    { name: 'Long arms from one crossing', in: { up: [-1, 0, 0, 0, 1, 2, 3, 4, 5, 6] } },
    { name: 'Two busy crossings side by side', in: { up: [-1, 0, 0, 0, 0, 1, 1, 1] } },
    { name: 'Two streets down from everywhere', in: { up: range(0, 15).map((i) => (i ? (i - 1) >> 1 : -1)) } },
  ],
  large: [1000, 20000],
  random(r, n) {
    const count = n === undefined ? r.int(1, 9) : n, near = r.chance(0.6)
    return { up: r.list(count, (i) => (i ? r.int(near ? Math.max(0, i - 3) : 0, i - 1) : -1)) }
  },
  worst: (n) => ({ up: range(-1, n - 1) }),
  approaches: [{ code: { js: `
function fewestBoxes(up) {
  const box = Array(up.length).fill(false);   //@ begin
  let boxes = 0;
  for (let i = up.length - 1; i > 0; i--) {
    if (box[i] || box[up[i]]) continue;     //@ has
    box[up[i]] = true;                      //@ box
    boxes++;                                  //@ box
  }
  return boxes;                               //@ end
}
` } }],
}
