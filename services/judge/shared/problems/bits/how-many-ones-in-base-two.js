// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'countOnes',
    takes: { n: { type: 'int', label: 'The number', min: 0, max: 2147483647, most: 255 } },
    gives: 'int',
  },
  examples: [
    { in: { n: 75 }, out: 4, why: '75 is 64 + 8 + 2 + 1, in base two 1001011. These are four ones and three zeros.' },
    { in: { n: 16 }, out: 1, why: '16 is 10000 in base two. Only the fifth pupil is there.' },
    { in: { n: 0 }, out: 0, why: 'Nobody has come today.' },
  ],
  cases: [
    { name: 'The number 1', in: { n: 1 } },
    { name: 'All 31 places are on', in: { n: 2147483647 } },
    { name: 'Only the highest place', in: { n: 1073741824 } },
    { name: 'Every second place', in: { n: 1431655765 } },
    { name: 'Only places in the upper half', in: { n: 2147418112 } },
    { name: 'A single one at the end', in: { n: 129 } },
    { name: 'Ones in base ten', in: { n: 111 } },
  ],
  random: (r) => ({ n: r.int(0, 255) }),
  approaches: [{ code: { js: `
function countOnes(n) {
  const masks = [0x55555555, 0x33333333, 0x0f0f0f0f, 0x00ff00ff, 0x0000ffff];   //@ begin
  let shift = 1;
  for (const mask of masks) {
    n = (n & mask) + (n >> shift & mask);            //@ add
    shift *= 2;
  }
  return n;                                          //@ end
}
` } }],
}
