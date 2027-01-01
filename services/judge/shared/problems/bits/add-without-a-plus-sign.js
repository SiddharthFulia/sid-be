// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'addUp',
    takes: {
      a: { type: 'int', label: 'First number a', min: -1000000000, max: 1000000000, most: 255 },
      b: { type: 'int', label: 'Second number b', min: -1000000000, max: 1000000000, most: 255 },
    },
    gives: 'int',
  },
  examples: [
    { in: { a: 13, b: 11 }, out: 24, why: '01101 and 01011 make 11000, that is 16 + 8. Not one of these two lamps is easy to see in advance: four of the five columns send a 1 to the left.' },
    { in: { a: 3, b: -5 }, out: -2, why: 'Three steps on from −5 on the ring is −2.' },
    { in: { a: 9, b: -9 }, out: 0, why: 'The last carry falls out of the row at the left end, and all 32 lamps are off.' },
    { in: { a: 20, b: 9 }, out: 29, why: '10100 and 01001 have no lamp in common, so nothing is carried. That is the easy case.' },
  ],
  cases: [
    { name: 'Nothing to add', in: { a: 0, b: 0 } },
    { name: 'One carry through many columns', in: { a: 255, b: 1 } },
    { name: 'Two equal numbers', in: { a: 85, b: 85 } },
    { name: 'Both negative', in: { a: -6, b: -7 } },
    { name: 'One step from −1 to 0', in: { a: -1, b: 1 } },
    { name: 'One step from 0 to −1', in: { a: 0, b: -1 } },
    { name: 'The second one is negative', in: { a: 100, b: -37 } },
    { name: 'The largest numbers', in: { a: 1000000000, b: 1000000000 } },
    { name: 'The smallest numbers', in: { a: -1000000000, b: -1000000000 } },
    { name: 'Far apart', in: { a: -1000000000, b: 999999999 } },
  ],
  random: (r) => ({ a: r.int(-40, 60), b: r.int(-40, 60) }),
  approaches: [{ code: { js: `
function addUp(a, b) {
  let sum = a, carry = b;                     //@ begin
  while (carry !== 0) {
    const without = sum ^ carry;              //@ single
    carry = (sum & carry) << 1;               //@ push
    sum = without;                            //@ push
  }
  return sum;                                 //@ done
}
` } }],
}
