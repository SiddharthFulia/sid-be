// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['sorting'],
  call: {
    name: 'mostThings',
    takes: {
      prices: { type: 'int[]', label: 'Prices', min: 1, max: 1000000, least: 0, upTo: 20000, most: 7 },
      money: { type: 'int', label: 'Your money', min: 0, max: 1000000000, most: 999 },
    },
    gives: 'int',
  },
  examples: [
    { in: { prices: [22, 5, 14, 8, 6], money: 30 }, out: 3, why: '5, 6 and 8 cost 19 together. A fourth thing would bring it to 33.' },
    { in: { prices: [9, 4], money: 13 }, out: 2, why: 'Both together cost exactly 13. You may spend everything.' },
    { in: { prices: [7, 8], money: 6 }, out: 0, why: 'Each of the two costs more than you have.' },
  ],
  cases: [
    { name: 'An empty shelf', in: { prices: [], money: 50 } },
    { name: 'No money', in: { prices: [3, 1], money: 0 } },
    { name: 'Enough for everything', in: { prices: [1000000, 1, 500], money: 1000000000 } },
    { name: 'All cost the same', in: { prices: [4, 4, 4, 4], money: 11 } },
    { name: 'The cheap ones stand at the end', in: { prices: [20, 9, 3, 2, 1], money: 20 } },
    { name: 'One, two and three digits', in: { prices: [100, 9, 20, 10], money: 39 } },
    { name: 'One coin is missing', in: { prices: [6, 5, 7], money: 17 } },
    { name: 'Exactly the last coin', in: { prices: [6, 5, 7], money: 18 } },
  ],
  large: [20000],
  random: (r, n = r.int(0, 7)) => (n > 7 ? { prices: r.ints(n, 1, 1000000), money: 1000000000 } : { prices: r.ints(n, 1, 15), money: r.int(0, 45) }),
  worst: (n) => ({ prices: range(0, n).map((i) => 1 + ((i * 7919) % n)), money: Math.min(1000000000, (n * (n + 1)) / 2) }),
  approaches: [{ code: { js: `
function mostThings(prices, money) {
  const sorted = [...prices].sort((a, b) => a - b);         //@ sort
  let things = 0;
  for (const price of sorted) {
    if (price > money) break;                     //@ stop
    money -= price;                               //@ buy
    things++;                                     //@ buy
  }
  return things;                                  //@ end
}
` } }],
}
