// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['numbers'],
  call: {
    name: 'fewestBlankets',
    takes: { patches: { type: 'int', label: 'Patches', min: 1, max: 10000000, most: 30 } },
    gives: 'int',
  },
  examples: [
    { in: { patches: 12 }, out: 3, why: '4 + 4 + 4 = 12. Beginning with the largest blanket gives 9 + 1 + 1 + 1, and that is one more.' },
    { in: { patches: 28 }, out: 4, why: '9 + 9 + 9 + 1 = 28, and 25 + 1 + 1 + 1 as well. Three blankets are not possible.' },
    { in: { patches: 18 }, out: 2, why: 'Two blankets with a side of 3: 9 + 9 = 18.' },
    { in: { patches: 25 }, out: 1, why: 'All patches together make one blanket with a side of 5.' },
  ],
  cases: [
    { name: 'One patch', in: { patches: 1 } },
    { name: 'Two equal blankets', in: { patches: 2 } },
    { name: 'The first number that needs four', in: { patches: 7 } },
    { name: 'Four times 15', in: { patches: 60 } },
    { name: 'Sixteen times 7', in: { patches: 112 } },
    { name: 'Two large equal blankets', in: { patches: 200 } },
    { name: 'One less than a square', in: { patches: 8 } },
    { name: 'A square that leaves rest 1', in: { patches: 169 } },
    { name: 'Two very different blankets', in: { patches: 901 } },
  ],
  large: [10000, 10000000],
  random: (r, n) => ({ patches: n ?? r.int(1, 30) }),
  worst: (n) => ({ patches: n - (n % 8) - 1 }),
  approaches: [{ code: { js: `
function fewestBlankets(patches) {
  const square = (x) => Number.isInteger(Math.sqrt(x));
  if (square(patches)) return 1;                     //@ one yes-one
  for (let a = 1; a * a < patches; a++) {
    if (square(patches - a * a)) return 2;           //@ two yes-two
  }
  let m = patches;
  while (m % 4 === 0) m /= 4;                        //@ halve
  if (m % 8 === 7) return 4;                         //@ seven four
  return 3;                                          //@ end
}
` } }],
}
