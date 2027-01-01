// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const isPrime = (n) => { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true }
const primeUpTo = (n) => { while (n > 2 && !isPrime(n)) n--; return Math.max(n, 1) }
export default {
  level: 'medium',
  sections: ['number-theory'],
  call: {
    name: 'fullRounds',
    takes: { n: { type: 'long', label: 'Lamps in the ring', min: 1, max: 1000000000000, most: 60 } },
    gives: 'long',
  },
  examples: [
    { in: { n: 18 }, out: 6, why: '1, 5, 7, 11, 13 and 17 have nothing in common with 18. The 4 does not divide 18, but it shares the 2.' },
    { in: { n: 7 }, out: 6, why: '7 is prime, so the numbers 1 to 6 all fit. Only the 7 itself does not.' },
    { in: { n: 30 }, out: 8, why: '30 is 2 · 3 · 5. Left are 1, 7, 11, 13, 17, 19, 23 and 29. All but the 1 are prime here, but that is chance.' },
    { in: { n: 1 }, out: 1, why: '1 and 1 have only the factor 1 in common, so the 1 counts.' },
  ],
  cases: [
    { name: 'Two lamps', in: { n: 2 } },
    { name: 'Square of a prime', in: { n: 25 } },
    { name: 'A power of two', in: { n: 32 } },
    { name: 'Three different primes', in: { n: 42 } },
    { name: 'The last prime is above the root', in: { n: 58 } },
    { name: 'A large prime', in: { n: 99991 } },
    { name: 'Two large primes', in: { n: 1022117 } },
    { name: 'Six different primes', in: { n: 30030 } },
    { name: 'Primes that come several times', in: { n: 129600 } },
  ],
  large: [1000000, 200560490130, 1000000000000],
  random: (r, n) => ({ n: n ?? r.int(1, 60) }),
  worst: (n) => ({ n: primeUpTo(n) }),
  approaches: [{ code: { js: `
function fullRounds(n) {
  let count = n;                             //@ begin
  for (let p = 2; p * p <= n; p++) {         //@ look
    if (n % p !== 0) continue;
    count -= count / p;                      //@ shrink
    while (n % p === 0) n /= p;              //@ out
  }
  if (n > 1) count -= count / n;             //@ last
  return count;                              //@ end
}
` } }],
}
