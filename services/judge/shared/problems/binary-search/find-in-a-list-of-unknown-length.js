// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'placeOfBinder',
    takes: {
      binders: { type: 'int[]', label: 'Binders in the cellar', min: 0, max: 1000000000, least: 0, upTo: 100000, most: 24 },
      wanted: { type: 'int', label: 'Binder you want', min: 0, max: 1000000000 },
    },
    gives: 'int',
    valid: ({ binders }) => binders.some((x, i) => i && binders[i - 1] >= x) ? 'Binders in the cellar: the numbers have to rise, and none may be there twice.' : undefined,
  },
  examples: [
    { in: { binders: [3, 7, 8, 12, 15, 21, 24, 30, 33, 41, 46, 52], wanted: 46 }, out: 10, why: 'Binder 46 stands at place 10. The row ends one place later, but nobody told you that.' },
    { in: { binders: [5, 9, 14], wanted: 11 }, out: -1, why: 'Between 9 and 14 there is no binder 11.' },
    { in: { binders: [6, 10, 11, 17, 25], wanted: 6 }, out: 0, why: 'The very first binder is the right one. Places are counted from 0.' },
  ],
  hidden: [
    { name: 'An empty cellar', in: { binders: [], wanted: 5 }, breaks: 'Code that names the place where the binder should stand if it is missing.', catches: ['Names the place where the binder should stand if it is missing'] },
    { name: 'One binder, the right one', in: { binders: [4], wanted: 4 }, breaks: 'Code that never asks for place 0.', catches: ['Never asks for place 0'] },
    { name: 'One binder, a smaller one is wanted', in: { binders: [4], wanted: 1 }, breaks: 'Code that names the place where the binder should stand if it is missing.', catches: ['Names the place where the binder should stand if it is missing'] },
    { name: 'Larger than all binders', in: { binders: [2, 4, 6, 8, 10], wanted: 99 }, breaks: 'Code that names the place where the binder should stand if it is missing.', catches: ['Names the place where the binder should stand if it is missing'] },
    { name: 'Smaller than all binders', in: { binders: [20, 24, 26, 28], wanted: 7 }, breaks: 'Code that names the place where the binder should stand if it is missing.', catches: ['Names the place where the binder should stand if it is missing'] },
    { name: 'Exactly where the reach stops', in: { binders: [1, 3, 5, 7, 9, 11, 13, 15, 17, 19], wanted: 17 }, breaks: 'Code that leaves out the place where the doubling stopped.', catches: ['Leaves out the place where the doubling stopped'] },
    { name: 'Right behind a place that was asked', in: { binders: [1, 3, 5, 7, 9, 11, 13, 15, 17, 19], wanted: 11 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'The last binder', in: { binders: [2, 3, 5, 8, 13, 21], wanted: 21 }, breaks: 'Code that takes an empty tube for a number that is too small.', catches: ['Takes an empty tube for a number that is too small'] },
    { name: 'A gap where it should be', in: { binders: [10, 20, 30, 40, 50, 60, 70, 80, 90], wanted: 65 }, breaks: 'Code that names the place where the binder should stand if it is missing.', catches: ['Names the place where the binder should stand if it is missing'] },
    { name: 'Smallest and largest number', in: { binders: [0, 1000000000], wanted: 1000000000 }, breaks: 'Code that leaves out the place where the doubling stopped.', catches: ['Leaves out the place where the doubling stopped'] },
    { name: 'Number 0 stands at the front', in: { binders: [0, 3, 8], wanted: 0 }, breaks: 'Code that begins to double at place 1 and never looks at place 0.', catches: ['Never asks for place 0'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Code that names the place where the binder should stand if it is missing.', catches: ['Names the place where the binder should stand if it is missing'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Code that takes an empty tube for a number that is too small.', catches: ['Takes an empty tube for a number that is too small'] },
  ],
  random(r, n = r.int(0, 24)) {
    const binders = []
    let x = r.int(0, 5)
    for (let i = 0; i < n; i++) { binders.push(x); x += r.int(1, n > 24 ? 9000 : 4) }
    return { binders, wanted: n && r.chance(0.75) ? r.pick(binders) : r.int(0, x + 3) }
  },
  worst: (n) => ({ binders: range(0, n).map((i) => 3 * i + 1), wanted: 3 * (n - 1) + 1 }),
  approaches: [{ code: { js: `
function placeOfBinder(binders, wanted) {
  let lo = 0, hi = 1;                         //@ begin
  while (ask(binders, hi) < wanted) {
    lo = hi + 1;                              //@ double
    hi = 2 * hi;                              //@ double
  }
  while (lo <= hi) {                          //@ far
    const middle = Math.floor((lo + hi) / 2);
    const number = ask(binders, middle);
    if (number === wanted) return middle;     //@ found
    if (number < wanted) lo = middle + 1;     //@ right
    else hi = middle - 1;                     //@ left
  }
  return -1;                                  //@ none
}

function ask(binders, place) {
  // Behind the end: larger than every number
  return place < binders.length ? binders[place] : Infinity;
}
` } }],
}
