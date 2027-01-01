// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'lastChild',
    takes: {
      n: { type: 'int', label: 'Children', min: 1, max: 100000, most: 9 },
      k: { type: 'int', label: 'Words of the rhyme', min: 1, max: 1000000000, most: 99 },
    },
    gives: 'int',
  },
  examples: [
    { in: { n: 6, k: 4 }, out: 5, why: 'The children leave in this order: 4, 2, 1, 3, 6. Child 5 is left.' },
    { in: { n: 7, k: 3 }, out: 4, why: 'Every third one leaves: 3, 6, 2, 7, 5, 1.' },
    { in: { n: 4, k: 1 }, out: 4, why: 'With one word the child who begins leaves at once: 1, 2, 3.' },
    { in: { n: 1, k: 8 }, out: 1, why: 'Child 1 is alone from the beginning.' },
  ],
  cases: [
    { name: 'Two children, an even rhyme', in: { n: 2, k: 2 } },
    { name: 'Two children, an odd rhyme', in: { n: 2, k: 3 } },
    { name: 'As many words as children', in: { n: 5, k: 5 } },
    { name: 'One word more than children', in: { n: 7, k: 8 } },
    { name: 'Eight children, two words', in: { n: 8, k: 2 } },
    { name: '41 children, three words', in: { n: 41, k: 3 } },
    { name: 'The longest rhyme', in: { n: 9, k: 1000000000 } },
    { name: '1,000 children, seven words', in: { n: 1000, k: 7 } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 9)) => ({ n, k: n > 9 ? r.int(1, 1000000000) : r.int(1, 12) }),
  worst: (n) => ({ n, k: 999999937 }),
  approaches: [{ code: { js: `
function lastChild(n, k) {
  let place = 0;                 //@ one
  for (let m = 2; m <= n; m++)   //@ size
    place = (place + k) % m;     //@ back
  return place + 1;              //@ end
}
` } }],
}
