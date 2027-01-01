// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['numbers'],
  call: {
    name: 'firstCutsLast',
    takes: { rope: { type: 'int', label: 'Length of the rope', min: 1, max: 3000, most: 20 } },
    gives: 'bool',
  },
  examples: [
    { in: { rope: 10 }, out: true, why: 'The first cuts off 1 metre and leaves 9. The second can cut 1 or 3 and leaves 8 or 6. However it goes on, the first always finds a good cut, and at 1 metre the second is stuck.' },
    { in: { rope: 9 }, out: false, why: 'Only 1 and 3 fit. They leave 8 or 6, and both are good for the second sailor.' },
    { in: { rope: 1 }, out: false, why: 'There is no piece shorter than 1 metre, so the first cannot cut at all.' },
  ],
  cases: [
    { name: 'Two metres', in: { rope: 2 } },
    { name: 'Three metres', in: { rope: 3 } },
    { name: 'Four metres', in: { rope: 4 } },
    { name: 'Seven metres, only 1 fits', in: { rope: 7 } },
    { name: 'Many pieces fit', in: { rope: 12 } },
    { name: 'Odd with several pieces', in: { rope: 15 } },
    { name: 'A power of two', in: { rope: 16 } },
    { name: 'Twenty metres', in: { rope: 20 } },
  ],
  large: [500, 3000],
  random: (r, n) => ({ rope: n ? r.int(Math.ceil(n * 0.9), n) : r.int(1, 20) }),
  worst: (n) => ({ rope: n }),
  approaches: [{ code: { js: `
function firstCutsLast(rope) {
  return rope % 2 === 0;                               //@ even
}
` } }],
}
