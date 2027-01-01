// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['sorting'],
  call: {
    name: 'leastWaiting',
    takes: { minutes: { type: 'int[]', label: 'Minutes', min: 1, max: 100000000, least: 0, upTo: 10000, most: 7 } },
    gives: 'long',
  },
  examples: [
    { in: { minutes: [5, 2, 8, 3] }, out: 17, why: 'In the order 2, 3, 5, 8 the four wait 0, 2, 5 and 10 minutes.' },
    { in: { minutes: [1, 10] }, out: 1, why: 'If the quick one goes first, the other waits 1 minute. The other way round it would be 10.' },
    { in: { minutes: [4, 4, 4] }, out: 12, why: 'All orders are equal here: 0 + 4 + 8.' },
  ],
  cases: [
    { name: 'Nobody', in: { minutes: [] } },
    { name: 'One person never waits', in: { minutes: [7] } },
    { name: 'Already in the best order', in: { minutes: [1, 2, 3, 4, 5] } },
    { name: 'Exactly the wrong way round', in: { minutes: [9, 6, 4, 1] } },
    { name: 'Some need the same time', in: { minutes: [3, 1, 3, 1, 2] } },
    { name: 'One, two and three digits', in: { minutes: [100, 9, 20, 3, 11] } },
    { name: 'One very long, many short', in: { minutes: [500, 1, 1, 1, 1, 1, 1] } },
    { name: 'Too much for 32 bits', in: { minutes: range(0, 8).map((i) => 100000000 - 7 * i) } },
  ],
  large: [1000, 10000],
  random: (r, n = null) => ({ minutes: r.ints(n ?? r.int(0, 6), 1, n ? 100000000 : r.pick([9, 30])) }),
  worst: (n) => ({ minutes: range(0, n).map((i) => 1 + ((i * 7919) % 100003)) }),
  approaches: [{ code: { js: `
function leastWaiting(minutes) {
  const order = [...minutes].sort((a, b) => a - b);       //@ sort
  let total = 0, passed = 0;
  for (const own of order) {
    total += passed;                            //@ wait
    passed += own;                              //@ pass
  }
  return total;                                 //@ end
}
` } }],
}
