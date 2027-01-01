// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'lowestOne',
    takes: { n: { type: 'int', label: 'Number of jars', min: 1, max: 2147483647, most: 255 } },
    gives: 'int',
  },
  examples: [
    { in: { n: 88 }, out: 8, why: '88 jars fill 11 boxes of 8. With boxes of 16, five would be full and 8 jars would be left over. In base two 88 is 1011000.' },
    { in: { n: 7 }, out: 1, why: 'An odd number of jars never fits into boxes of 2 or more.' },
    { in: { n: 64 }, out: 64, why: '64 is a power of two itself: a single box holds all jars.' },
  ],
  cases: [
    { name: 'A single jar', in: { n: 1 } },
    { name: 'The largest number is odd', in: { n: 2147483647 } },
    { name: 'The largest power of two', in: { n: 1073741824 } },
    { name: 'One more than a power', in: { n: 65 } },
    { name: 'Two ones far apart', in: { n: 1610612736 } },
    { name: 'Halved only once', in: { n: 6 } },
    { name: 'Many zeros at the end', in: { n: 12582912 } },
    { name: 'Only ones', in: { n: 255 } },
  ],
  random: (r) => ({ n: r.pick([1, 1, 2, 4, 8, 16]) * r.int(1, 15) }),
  worst: (n) => ({ n: 2 ** Math.floor(Math.log2(n)) }),
  approaches: [{ code: { js: `
function lowestOne(n) {
  const minus = -n;                                  //@ minus
  const both = n & minus;                            //@ both
  return both;                                       //@ end
}
` } }],
}
