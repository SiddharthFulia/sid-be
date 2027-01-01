// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const buns = (n) => `${n} ${n === 1 ? 'bun' : 'buns'}`
export default {
  level: 'medium',
  call: {
    name: 'waysToShare',
    takes: {
      buns: { type: 'int', label: 'Buns', min: 0, max: 30000, most: 5 },
      people: { type: 'int', label: 'People', min: 1, max: 30000, most: 5 },
    },
    gives: 'int',
  },
  examples: [
    { in: { buns: 4, people: 3 }, out: 15, why: 'The first person can take 0, 1, 2, 3 or 4 buns. Then 5, 4, 3, 2 or 1 ways are left for the other two, and that makes 15.' },
    { in: { buns: 2, people: 5 }, out: 15, why: 'Both buns for one person: 5 ways. One each for two of the five: 5 · 4 / 2 = 10 ways.' },
    { in: { buns: 5, people: 2 }, out: 6, why: 'The first one takes 0 to 5 buns, and the second one always gets what is left.' },
    { in: { buns: 0, people: 4 }, out: 1, why: 'Nobody gets anything. That is one way, not none.' },
  ],
  cases: [
    { name: 'One person takes everything', in: { buns: 5, people: 1 } },
    { name: 'Nothing left and one person', in: { buns: 0, people: 1 } },
    { name: 'A single bun', in: { buns: 1, people: 8 } },
    { name: 'As many buns as people', in: { buns: 6, people: 6 } },
    { name: 'Fewer buns than people', in: { buns: 3, people: 7 } },
    { name: 'One more than a hundred', in: { buns: 100, people: 2 } },
    { name: 'The count has six digits', in: { buns: 10, people: 11 } },
    { name: 'Five buns for a whole team', in: { buns: 5, people: 22 } },
    { name: 'Many buns for three', in: { buns: 700, people: 3 } },
  ],
  large: [12, 1000, 30000],
  random: (r, n) => (n ? { buns: r.int(n >> 1, n), people: r.int(n >> 1, n) } : { buns: r.int(0, 5), people: r.int(1, 5) }),
  worst: (n) => ({ buns: n, people: n }),
  approaches: [{ code: { js: `
const P = 99991;

function power(base, exponent) {
  let result = 1;
  while (exponent > 0) {
    if (exponent % 2 === 1) result = result * base % P;
    base = base * base % P;
    exponent = Math.floor(exponent / 2);
  }
  return result;
}

function waysToShare(buns, people) {
  let ways = 1, same = 1;                    //@ start
  for (let divider = 1; divider < people; divider++) {
    ways = ways * (buns + people - divider) % P;   //@ place
    same = same * divider % P;               //@ same
  }
  return ways * power(same, P - 2) % P;      //@ divide
}
` } }],
}
