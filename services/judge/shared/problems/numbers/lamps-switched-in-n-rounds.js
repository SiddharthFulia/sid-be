// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'lampsOn',
    takes: { n: { type: 'long', label: 'Lamps and rounds', min: 1, max: 100000000000000, most: 99 } },
    gives: 'int',
  },
  examples: [
    { in: { n: 20 }, out: 4, why: 'The lamps 1, 4, 9 and 16 are on in the end. All the others have been switched off again.' },
    { in: { n: 9 }, out: 3, why: 'Lamp 9 is pressed in the rounds 1, 3 and 9. Three times leaves it on.' },
    { in: { n: 3 }, out: 1, why: 'Only lamp 1 stays on. The lamps 2 and 3 are pressed twice each.' },
  ],
  cases: [
    { name: 'A single lamp', in: { n: 1 } },
    { name: 'The second one that stays on', in: { n: 4 } },
    { name: 'One before the next', in: { n: 24 } },
    { name: 'Exactly at the next', in: { n: 25 } },
    { name: 'One hundred', in: { n: 100 } },
    { name: 'One less than one hundred', in: { n: 99 } },
    { name: 'Fifty times fifty', in: { n: 2500 } },
  ],
  large: [5000, 100000000000000],
  random: (r, n) => {
    if (!n) return { n: r.int(1, 90) }
    const k = r.int(Math.floor(Math.sqrt(n) * 0.95), Math.floor(Math.sqrt(n)))
    return { n: r.pick([k * k, k * k - 1, k * k - r.int(1, k)]) }
  },
  worst: (n) => ({ n }),
  approaches: [{ code: { js: `
function lampsOn(n) {
  let k = Math.floor(Math.sqrt(n));          //@ root
  while (k * k > n) k--;                     //@ high
  while ((k + 1) * (k + 1) <= n) k++;        //@ low
  return k;                                  //@ end
}
` } }],
}
