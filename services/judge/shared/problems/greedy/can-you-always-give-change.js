// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'canServeAll',
    takes: { notes: { type: 'int[]', label: 'Notes in order', min: 10, max: 50, least: 0, upTo: 50000, most: 12 } },
    gives: 'bool',
    valid({ notes }) {
      const odd = notes.find((x) => ![10, 20, 50].includes(x))
      if (odd !== undefined) return `There is no note of ${odd} here. People pay with 10, 20 or 50.`
    },
  },
  examples: [
    { in: { notes: [10, 10, 10, 20, 20, 10, 50, 20] }, out: true, why: 'The passenger with the 50 gets two twenties. Then there is still a ten for the last one, who pays with 20.' },
    { in: { notes: [10, 20, 20] }, out: false, why: 'The second passenger gets the only ten. For the third there is just a twenty in the box, and that is too much.' },
    { in: { notes: [10, 10, 10, 10, 50] }, out: true, why: 'Four tens are 40 as well.' },
  ],
  cases: [
    { name: 'Nobody comes', in: { notes: [] } },
    { name: 'The first one pays with 20', in: { notes: [20, 10] } },
    { name: 'The first one pays with 50', in: { notes: [50] } },
    { name: 'Only tens', in: { notes: [10, 10, 10] } },
    { name: 'Just enough every time', in: { notes: [10, 20, 10, 20, 50] } },
    { name: 'Enough money, but not in the right notes', in: { notes: [10, 10, 20, 20, 10, 50, 20, 20] } },
    { name: 'One twenty and two tens', in: { notes: [10, 10, 10, 20, 50] } },
    { name: 'Two people with 50', in: { notes: [10, 10, 10, 10, 20, 20, 10, 50, 50] } },
    { name: 'Three twenties, but no ten', in: { notes: [10, 10, 10, 20, 20, 20, 50, 20] } },
    { name: 'The tens are needed later', in: { notes: [10, 10, 10, 10, 20, 20, 50, 20, 20] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(3, 12)) {
    const notes = []
    let tens = 0, high = 0
    const daring = n <= 12 && r.chance(0.5)
    while (notes.length < n) {
      const x = r.pick(n > 12 ? [10, 10, 10, 10, 20, 20, 50] : [10, 10, 10, 20, 20, 50])
      if (x === 10) tens++
      else if (x === 20) { if (tens < 1 && !daring) continue; tens--; high++ }
      else { if (high >= 2) high -= 2; else if (high === 1 && tens >= 2) { high--; tens -= 2 } else if (tens >= 4) tens -= 4; else if (!daring || notes.length < 3) continue }
      notes.push(x)
    }
    return { notes }
  },
  worst: (n) => ({ notes: Array.from({ length: n }, (_, i) => (i < 0.6 * n ? 10 : i < 0.8 * n ? 20 : i < 0.8 * n + 0.18 * n ? 50 : 10)) }),
  approaches: [{ code: { js: `
function canServeAll(notes) {
  let tens = 0, twenties = 0;                                //@ start
  for (const note of notes) {
    if (note === 10) {
      tens++;                                                //@ ten
    } else if (note === 20) {
      tens--;                                                //@ twenty
      twenties++;                                            //@ twenty
    } else {
      const use = Math.min(2, twenties);                     //@ fifty
      twenties -= use;                                       //@ fifty
      tens -= 4 - 2 * use;                                   //@ fifty
    }
    if (tens < 0) return false;                              //@ check
  }
  return true;                                               //@ end
}
` } }],
}
