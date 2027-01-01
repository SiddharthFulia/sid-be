// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['offline-methods'],
  call: {
    name: 'coloursInFamilies',
    takes: {
      mother: { type: 'int[]', label: 'Mother of each plant', min: -1, max: 19999, least: 1, upTo: 20000, most: 9 },
      colour: { type: 'int[]', label: 'Colour of each plant', min: 1, max: 99999, least: 1, upTo: 20000, most: 9 },
    },
    gives: 'int[]',
    valid({ mother, colour }) {
      if (colour.length !== mother.length) return 'Both lists need one entry for each plant.'
      if (mother[0] !== -1) return 'Plant 0 was bought, so its mother is -1.'
      const odd = mother.findIndex((p, i) => i && (p < 0 || p >= i))
      return odd > 0 ? `The mother of plant ${odd} has to be a plant with a smaller number, 0 to ${odd - 1}.` : undefined
    },
  },
  examples: [
    { in: { mother: [-1, 0, 0, 1, 1, 1, 2, 3], colour: [20, 30, 20, 40, 30, 50, 40, 20] }, out: [4, 4, 2, 2, 1, 1, 1, 1], why: 'The family of plant 1 is 1, 3, 4, 5 and 7. Their colours are 30, 40, 30, 50 and 20. The 30 is there twice but counts once, so there are 4.' },
    { in: { mother: [-1, 0, 1, 2], colour: [15, 60, 15, 60] }, out: [2, 2, 2, 1], why: 'Each plant is a cutting of the one before. Only plant 3 has nobody after it, so its family has just its own colour.' },
    { in: { mother: [-1, 0, 0, 0], colour: [70, 70, 70, 70] }, out: [1, 1, 1, 1], why: 'All four plants have the same colour.' },
  ],
  cases: [
    { name: 'One plant', in: { mother: [-1], colour: [99999] } },
    { name: 'All colours different', in: { mother: [-1, 0, 0, 1, 1, 2, 2], colour: [11, 12, 13, 14, 15, 16, 17] } },
    { name: 'The same colour in two branches', in: { mother: [-1, 0, 0, 1, 2], colour: [10, 20, 30, 40, 40] } },
    { name: 'The mother’s colour comes back below', in: { mother: [-1, 0, 1, 2, 3], colour: [33, 44, 33, 55, 44] } },
    { name: 'One line, every colour new', in: { mother: range(-1, 7), colour: range(51, 59) } },
    { name: 'Many cuttings from one plant', in: { mother: [-1, 0, 0, 0, 0, 0], colour: [12, 13, 14, 13, 14, 15] } },
    { name: 'A small branch next to a large one', in: { mother: [-1, 0, 0, 2, 2, 3, 3, 4], colour: [21, 22, 23, 24, 25, 22, 26, 21] } },
    { name: 'The colours of 1 and 2 are equal sets', in: { mother: [-1, 0, 0, 1, 2], colour: [80, 81, 82, 82, 81] } },
  ],
  large: [1000, 20000],
  random(r, n) {
    const count = n === undefined ? r.int(1, 9) : n, near = r.chance(0.5), kinds = n === undefined ? r.int(2, 6) : r.chance(0.5) ? 60 : 89999
    return { mother: r.list(count, (i) => (i ? r.int(near ? Math.max(0, i - 3) : 0, i - 1) : -1)), colour: r.list(count, () => r.int(10, 10 + kinds)) }
  },
  worst: (n) => ({ mother: range(-1, n - 1), colour: range(1, n + 1) }),
  approaches: [{ code: { js: `
function coloursInFamilies(mother, colour) {
  const n = mother.length, kinds = Array(n);
  const sets = colour.map((c) => new Set([c]));   //@ begin
  for (let v = n - 1; v > 0; v--) {
    kinds[v] = sets[v].size;                  //@ count
    let small = sets[v], large = sets[mother[v]];
    if (small.size > large.size) [small, large] = [large, small];   //@ swap
    for (const c of small) large.add(c);      //@ pour
    sets[mother[v]] = large;
    sets[v] = null;
  }
  kinds[0] = sets[0].size;                    //@ root
  return kinds;                               //@ end
}
` } }],
}
