// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'medium',
  call: {
    name: 'mostPeople',
    takes: { people: { type: 'int[]', label: 'People reached from each hill', min: 0, max: 1000, least: 1, upTo: 100000, most: 8 } },
    gives: 'int',
  },
  examples: [
    { in: { people: [6, 3, 2, 8, 9, 7] }, out: 21, why: '6 + 8 + 7 = 21. Taking every other hill gives only 17 or 18.' },
    { in: { people: [6, 7, 5] }, out: 11, why: '6 + 5 is more than the 7 between them.' },
    { in: { people: [5, 1, 8, 4] }, out: 13, why: '5 + 8 = 13. The last hill stays empty.' },
  ],
  cases: [
    { name: 'One hill', in: { people: [8] } },
    { name: 'Two hills', in: { people: [3, 7] } },
    { name: 'Nobody anywhere', in: { people: [0, 0, 0] } },
    { name: 'All equal', in: { people: [5, 5, 5, 5, 5] } },
    { name: 'A large one between small ones', in: { people: [2, 1, 1000, 4, 3] } },
    { name: 'Two empty hills in the middle', in: { people: [9, 1, 1, 9] } },
    { name: 'The largest numbers are the wrong ones', in: { people: [8, 9, 8, 1, 8, 9, 8] } },
    { name: 'Best without the last hill', in: { people: [2, 9, 1] } },
    { name: 'Rising numbers', in: { people: [1, 2, 3, 4, 5, 6, 7] } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 8)) => ({ people: r.ints(n, 0, n > 8 ? 1000 : r.pick([3, 9, 20])) }),
  worst: (n) => ({ people: upTo(n).map((i) => (i * 7919) % 1001) }),
  approaches: [{ code: { js: `
function mostPeople(people) {
  let empty = 0, mast = 0;                //@ begin
  for (const here of people) {
    const withMast = empty + here;        //@ mast
    empty = Math.max(empty, mast);        //@ empty
    mast = withMast;
  }
  return Math.max(empty, mast);           //@ end
}
` } }],
}
