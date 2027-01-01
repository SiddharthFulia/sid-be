// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['dp-sequences', 'dp-advanced'],
  call: {
    name: 'lampsFor',
    takes: { n: { type: 'int', label: 'Visitors in the evening', min: 0, max: 100000, most: 15 } },
    gives: 'int[]',
  },
  examples: [
    { in: { n: 9 }, out: [0, 1, 1, 2, 1, 2, 2, 3, 1, 2], why: 'At 7 the lamps 4, 2 and 1 burn, that is three. At 8 a single new lamp comes on and these three go out.' },
    { in: { n: 2 }, out: [0, 1, 1], why: '1 and 2 each have a lamp of their own.' },
    { in: { n: 0 }, out: [0], why: 'Nobody came. The list still has an entry for the 0, and no lamp burns.' },
  ],
  cases: [
    { name: 'One visitor', in: { n: 1 } },
    { name: 'Three visitors', in: { n: 3 } },
    { name: 'All three lamps on at the end', in: { n: 7 } },
    { name: 'A new lamp comes on at the end', in: { n: 8 } },
    { name: 'Stops in the middle of a block', in: { n: 13 } },
    { name: 'All four lamps on at the end', in: { n: 15 } },
    { name: 'More than sixteen numbers', in: { n: 40 } },
  ],
  large: [1000, 100000],
  random: (r, n) => ({ n: n ? r.int(Math.ceil(n / 2), n) : r.int(0, 15) }),
  worst: (n) => ({ n }),
  approaches: [{ code: { js: `
function lampsFor(n) {
  const counts = [0];                         //@ begin
  for (let i = 1; i <= n; i++) {
    counts.push(counts[i & (i - 1)] + 1);     //@ look
  }
  return counts;                              //@ done
}
` } }],
}
