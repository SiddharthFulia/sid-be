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
  hidden: [
    { name: 'One patch', in: { patches: 1 }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'Two equal blankets', in: { patches: 2 }, breaks: 'Code that uses each size of blanket only once.', catches: ['Uses each size of blanket only once'] },
    { name: 'The first number that needs four', in: { patches: 7 }, breaks: 'Code that believes that three are always enough.', catches: ['Believes that three are always enough', 'Uses each size of blanket only once'] },
    { name: 'Four times 15', in: { patches: 60 }, breaks: 'Code that looks at the rest by 8 without dividing by 4 first.', catches: ['Looks at the rest by 8 without dividing by 4 first', 'Believes that three are always enough', 'Uses each size of blanket only once'] },
    { name: 'Sixteen times 7', in: { patches: 112 }, breaks: 'Code that always sews the largest blanket that still fits, or that looks at the rest by 8 without dividing by 4 first.', catches: ['Always sews the largest blanket that still fits', 'Looks at the rest by 8 without dividing by 4 first', 'Believes that three are always enough', 'Uses each size of blanket only once'] },
    { name: 'Two large equal blankets', in: { patches: 200 }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'One less than a square', in: { patches: 8 }, breaks: 'Code that uses each size of blanket only once.', catches: ['Uses each size of blanket only once'] },
    { name: 'A square that leaves rest 1', in: { patches: 169 }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'Two very different blankets', in: { patches: 901 }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'Random, size 10,000,000', size: 10000000, make: 'random', breaks: 'Ways that are right but too slow. “The answer for every smaller number first” runs out of time here.', catches: ['every-smaller-number-first', 'Always sews the largest blanket that still fits'] },
    { name: 'Hardest, size 10,000,000', size: 10000000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “The answer for every smaller number first” runs out of time here.', catches: ['every-smaller-number-first', 'Always sews the largest blanket that still fits', 'Believes that three are always enough'] },
  ],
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
