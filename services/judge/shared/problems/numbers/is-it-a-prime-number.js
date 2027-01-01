// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const isPrime = (n) => { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true }
const primeUpTo = (n) => { while (!isPrime(n)) n--; return n }
export default {
  level: 'easy',
  sections: ['number-theory'],
  call: {
    name: 'isPrime',
    takes: { n: { type: 'long', label: 'Number of people', min: 0, max: 1000000000000, most: 150 } },
    gives: 'bool',
  },
  examples: [
    { in: { n: 37 }, out: true, why: 'Whatever length the rows get, somebody is left over. Only one single row of 37 works.' },
    { in: { n: 91 }, out: false, why: '7 rows of 13 are a full rectangle, although neither 2, 3 nor 5 divides 91.' },
    { in: { n: 49 }, out: false, why: '7 rows of 7. It is the only rectangle for 49, and it is a square.' },
    { in: { n: 1 }, out: false, why: 'A prime number has to be larger than 1.' },
  ],
  cases: [
    { name: 'Nobody', in: { n: 0 } },
    { name: 'The smallest prime, the only even one', in: { n: 2 } },
    { name: 'Three', in: { n: 3 } },
    { name: 'The smallest square', in: { n: 4 } },
    { name: 'Nothing but threes', in: { n: 27 } },
    { name: 'Square of 11', in: { n: 121 } },
    { name: 'No divisor below 11', in: { n: 143 } },
    { name: 'The largest prime below a million', in: { n: 999983 } },
    { name: 'Square of a prime, above 32 bits', in: { n: 2148229801 } },
    { name: 'The largest n', in: { n: 1000000000000 } },
  ],
  large: [1000000, 1000000000000],
  random(r, n) {
    if (!n) return { n: r.chance(0.3) ? r.pick([0, 1, 4, 9, 25, 49, 77, 121, 143]) : r.int(0, 99) }
    const root = Math.floor(Math.sqrt(n))
    return { n: primeUpTo(r.int(Math.ceil(root / 2) + 1, root)) * primeUpTo(root) }
  },
  worst: (n) => ({ n: primeUpTo(n) }),
  approaches: [{ code: { js: `
function isPrime(n) {
  if (n < 4) return n > 1;                 //@ small known
  if (n % 2 === 0 || n % 3 === 0) return false;   //@ three divided
  for (let d = 5; d * d <= n; d += 6) {    //@ look
    if (n % d === 0 || n % (d + 2) === 0)  //@ look
      return false;                        //@ found
  }
  return true;                             //@ end
}
` } }],
}
