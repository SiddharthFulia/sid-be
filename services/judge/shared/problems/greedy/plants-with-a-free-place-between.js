// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'mostNewPlants',
    takes: { bed: { type: 'int[]', label: 'Places, 1 is taken', min: 0, max: 1, least: 1, upTo: 100000, most: 14 } },
    gives: 'int',
    valid({ bed }) {
      const i = bed.findIndex((x, k) => x && bed[k + 1])
      if (i >= 0) return `Places ${i} and ${i + 1} are neighbours and both taken. The bed has to keep to the rule from the start.`
    },
  },
  examples: [
    { in: { bed: [1, 0, 0, 0, 0, 0, 1, 0, 0] }, out: 3, why: 'New plants fit on places 2, 4 and 8. Whoever takes place 3 in the middle of the gap gets only two.' },
    { in: { bed: [1, 0, 0, 1, 0, 0, 0, 1] }, out: 1, why: 'Of two free places between plants each has a neighbour. Of three the one in the middle can be used.' },
    { in: { bed: [0, 0, 0, 0] }, out: 2, why: 'At the edges there is only one neighbour. Places 0 and 2 work, for example.' },
  ],
  cases: [
    { name: 'One free place', in: { bed: [0] } },
    { name: 'One place, taken', in: { bed: [1] } },
    { name: 'Two free places', in: { bed: [0, 0] } },
    { name: 'Seven free places', in: { bed: [0, 0, 0, 0, 0, 0, 0] } },
    { name: 'Already full', in: { bed: [1, 0, 1, 0, 1] } },
    { name: 'Both edges and a gap of five', in: { bed: [0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0] } },
    { name: 'Room at both edges', in: { bed: [0, 0, 1, 0, 1, 0, 0] } },
    { name: 'Only one plant, near the edge', in: { bed: [0, 1, 0, 0, 0, 0, 0] } },
    { name: 'Four free places between two plants', in: { bed: [1, 0, 0, 0, 0, 1] } },
    { name: 'Nine free places between two plants', in: { bed: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1] } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(4, 14)) {
    const bed = [], often = r.pick([0.1, 0.25])
    for (let i = 0; i < n; i++) bed.push(!bed[i - 1] && r.chance(often) ? 1 : 0)
    return { bed }
  },
  worst: (n) => ({ bed: Array(n).fill(0) }),
  approaches: [{ code: { js: `
function mostNewPlants(bed) {
  let more = 0, left = 0;                                    //@ start
  for (let i = 0; i < bed.length; i++) {
    const right = i + 1 < bed.length ? bed[i + 1] : 0;
    let here = bed[i];
    if (here === 0 && left === 0 && right === 0) {           //@ look
      here = 1;                                              //@ plant
      more++;                                                //@ plant
    }
    left = here;
  }
  return more;                                               //@ end
}
` } }],
}
