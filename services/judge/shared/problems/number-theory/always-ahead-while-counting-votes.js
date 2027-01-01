// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['dp-advanced'],
  call: {
    name: 'alwaysAhead',
    takes: {
      lake: { type: 'int', label: 'Votes for the lake', min: 1, max: 30000, most: 5 },
      zoo: { type: 'int', label: 'Votes for the zoo', min: 0, max: 29999, most: 3 },
    },
    gives: 'int',
    valid: ({ lake, zoo }) => (zoo >= lake ? 'The lake has to have more votes than the zoo.' : undefined),
  },
  examples: [
    { in: { lake: 4, zoo: 2 }, out: 5, why: 'With L for the lake and Z for the zoo: LLLLZZ, LLLZLZ, LLLZZL, LLZLLZ and LLZLZL. The other 10 of the 15 orders have a tie somewhere.' },
    { in: { lake: 3, zoo: 1 }, out: 2, why: 'LLLZ and LLZL. In LZLL there is a tie after two slips, and ZLLL begins with the zoo.' },
    { in: { lake: 5, zoo: 3 }, out: 14, why: 'The 3 Z can take 3 of the 8 places in 8 · 7 · 6 / 6 = 56 ways. In a quarter of these orders the lake is never caught.' },
    { in: { lake: 2, zoo: 0 }, out: 1, why: 'There is only one order, LL.' },
  ],
  cases: [
    { name: 'One slip', in: { lake: 1, zoo: 0 } },
    { name: 'Two to one', in: { lake: 2, zoo: 1 } },
    { name: 'One more than the other', in: { lake: 5, zoo: 4 } },
    { name: 'A single vote against', in: { lake: 9, zoo: 1 } },
    { name: 'All for the lake', in: { lake: 40, zoo: 0 } },
    { name: 'A narrow win', in: { lake: 9, zoo: 8 } },
    { name: 'The number has six digits', in: { lake: 13, zoo: 10 } },
  ],
  large: [14, 1000, 30000],
  random(r, n) {
    const lake = n ? r.int(n - (n >> 2), n) : r.int(1, 5)
    return { lake, zoo: n ? r.int(n >> 1, lake - 1) : r.int(0, Math.min(3, lake - 1)) }
  },
  worst: (n) => ({ lake: n, zoo: n - 1 }),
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

function choose(n, k) {
  let up = 1, down = 1;
  for (let i = 1; i <= k; i++) {
    up = up * (n + 1 - i) % P;
    down = down * i % P;
  }
  return up * power(down, P - 2) % P;
}

function alwaysAhead(lake, zoo) {
  const every = choose(lake + zoo, zoo);     //@ every
  const zooFirst = choose(lake + zoo - 1, lake);   //@ first
  return (every + 2 * P - 2 * zooFirst) % P;   //@ end
}
` } }],
}
