// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['graph-search'],
  call: {
    name: 'oneAnswersAll',
    takes: { passesTo: { type: 'int[]', label: 'Passes questions on to', min: -1, max: 49999, least: 1, upTo: 50000, most: 8 } },
    gives: 'bool',
    valid({ passesTo }) {
      if (passesTo.some((p) => p >= passesTo.length)) return `The people have the numbers 0 to ${passesTo.length - 1}.`
      if (passesTo.some((p, i) => p === i)) return 'Nobody passes a question on to the own number. Write -1 for someone who answers.'
      return undefined
    },
  },
  examples: [
    { in: { passesTo: [2, 5, 5, 2, 1, -1, 3, 2] }, out: true, why: 'Only person 5 gives answers, and everybody leads there. The longest way is 6, 3, 2, 5.' },
    { in: { passesTo: [1, -1, 3, 4, 2] }, out: false, why: 'Only person 1 gives answers. But 2, 3 and 4 pass their questions round in a circle and never get there.' },
    { in: { passesTo: [2, 3, -1, -1, 2] }, out: false, why: 'There is no circle, but two people give answers. Questions to 1 or 3 end at 3, all others at 2.' },
  ],
  cases: [
    { name: 'One person who answers', in: { passesTo: [-1] } },
    { name: 'Two ask each other', in: { passesTo: [1, 0] } },
    { name: 'Nobody answers', in: { passesTo: [3, 0, 1, 2, 0] } },
    { name: 'All ask the same person', in: { passesTo: [4, 4, 4, 4, -1, 4] } },
    { name: 'One long row', in: { passesTo: [1, 2, 3, 4, 5, 6, -1] } },
    { name: 'A way that runs into a circle', in: { passesTo: [-1, 0, 3, 4, 5, 3, 2] } },
    { name: 'Circle of two far from person 0', in: { passesTo: [-1, 0, 0, 1, 5, 4] } },
    { name: 'Two groups, both without a circle', in: { passesTo: [-1, 0, 1, -1, 3, 4] } },
    { name: 'Nobody asks anybody', in: { passesTo: [-1, -1, -1] } },
    { name: 'A long row, the end of it in a circle', in: { passesTo: [...range(1, 30), 20, -1] } },
  ],
  large: [1000, 50000],
  random(r, n) {
    const count = n === undefined ? r.int(1, 8) : n, near = r.chance(0.5), names = r.shuffle(range(0, count)), passesTo = Array(count).fill(-1)
    for (let i = 1; i < count; i++) passesTo[names[i]] = names[r.int(near ? Math.max(0, i - 3) : 0, i - 1)]
    if (count > 1 && r.chance(0.55)) {
      const v = names[r.int(1, count - 1)]
      const other = names[r.int(0, count - 1)]
      passesTo[v] = r.chance(0.25) || other === v ? -1 : other
    }
    return { passesTo }
  },
  worst: (n) => ({ passesTo: range(0, n).map((i) => (i + 1 < n ? i + 1 : -1)) }),
  approaches: [{ code: { js: `
function oneAnswersAll(passesTo) {
  const n = passesTo.length;
  if (passesTo.filter((p) => p < 0).length !== 1) return false;   //@ one
  const walk = Array(n).fill(-1);
  for (let start = 0; start < n; start++) {
    let v = start;
    while (v >= 0 && walk[v] < 0) {
      walk[v] = start;                              //@ mark
      v = passesTo[v];
    }
    if (v < 0 || walk[v] < start) continue;         //@ known
    return false;                                   //@ circle
  }
  return true;                                      //@ end
}
` } }],
}
