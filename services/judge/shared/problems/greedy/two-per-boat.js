// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['two-pointers'],
  call: {
    name: 'fewestBoats',
    takes: {
      people: { type: 'int[]', label: 'Weights', min: 1, max: 1000000, least: 0, upTo: 20000, most: 7 },
      limit: { type: 'int', label: 'A boat carries', min: 1, max: 1000000, most: 999 },
    },
    gives: 'int',
    valid({ people, limit }) {
      const heavy = people.find((x) => x > limit)
      if (heavy !== undefined) return `A person of ${heavy} is too heavy for a boat that carries ${limit}.`
    },
  },
  examples: [
    { in: { people: [50, 80, 60, 70, 90, 35], limit: 120 }, out: 4, why: '80 with 35 and 70 with 50. For 90 and for 60 nobody is left who would fit beside them.' },
    { in: { people: [40, 40, 40], limit: 120 }, out: 2, why: 'By weight all three could go together, but there are only two seats.' },
    { in: { people: [30, 90, 70, 10], limit: 100 }, out: 2, why: '90 with 10 and 70 with 30. Both boats carry exactly what they can.' },
  ],
  cases: [
    { name: 'An empty group', in: { people: [], limit: 50 } },
    { name: 'One person', in: { people: [50], limit: 50 } },
    { name: 'Everyone needs a boat', in: { people: [6, 7, 9, 8], limit: 10 } },
    { name: 'Neighbours by weight are a bad match', in: { people: [1, 2, 3, 4], limit: 5 } },
    { name: 'One heavy person, many light ones', in: { people: [9, 1, 1, 1, 1], limit: 10 } },
    { name: 'The middle one is left over', in: { people: [2, 5, 8], limit: 10 } },
    { name: 'One, two and three digits', in: { people: [9, 100, 101, 10], limit: 110 } },
    { name: 'As heavy as possible', in: { people: [1000000, 1, 999999], limit: 1000000 } },
    { name: 'Everybody fills a boat alone', in: { people: [1, 1, 1], limit: 1 } },
  ],
  large: [1000, 20000],
  random(r, n = null) {
    const limit = n ? 1000000 : r.int(8, 20)
    return { people: r.ints(n ?? r.int(0, 7), 1, limit), limit }
  },
  worst: (n) => ({ people: range(0, n).map((i) => 1 + ((i * 7919) % n)), limit: n }),
  approaches: [{ code: { js: `
function fewestBoats(people, limit) {
  const weights = [...people].sort((a, b) => a - b);        //@ sort
  let light = 0, heavy = weights.length - 1;      //@ sort
  let boats = 0;
  while (light <= heavy) {
    if (weights[light] + weights[heavy] <= limit) {         //@ both
      light++;                                    //@ both
    }
    heavy--;                                      //@ alone
    boats++;                                      //@ alone
  }
  return boats;                                   //@ end
}
` } }],
}
