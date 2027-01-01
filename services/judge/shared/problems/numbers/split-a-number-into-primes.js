// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const isPrime = (n) => { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true }
const primeUpTo = (n) => { while (!isPrime(n)) n--; return n }
export default {
  level: 'easy',
  call: {
    name: 'primeFactors',
    takes: { n: { type: 'long', label: 'Number to split', min: 1, max: 1000000000000, most: 400 } },
    gives: 'long[]',
  },
  examples: [
    { in: { n: 348 }, out: [2, 2, 3, 29], why: '2 · 2 · 3 · 29 is 348. The 2 is needed twice, and 29 cannot be split any further.' },
    { in: { n: 64 }, out: [2, 2, 2, 2, 2, 2], why: '64 is 2 as a factor six times, and nothing else.' },
    { in: { n: 53 }, out: [53], why: '53 is prime, so it is its own only factor.' },
    { in: { n: 1 }, out: [], why: 'No prime divides 1, so there is nothing to name.' },
  ],
  cases: [
    { name: 'The smallest prime', in: { n: 2 } },
    { name: 'Square of a prime', in: { n: 49 } },
    { name: 'Two neighbouring primes', in: { n: 323 } },
    { name: 'Twice a prime', in: { n: 334 } },
    { name: 'Many small primes', in: { n: 360 } },
    { name: 'Different primes, each once', in: { n: 30030 } },
    { name: 'Above 32 bits', in: { n: 4294967296 } },
    { name: 'The largest n', in: { n: 1000000000000 } },
  ],
  large: [1000000, 1000000000000],
  random(r, n) {
    if (!n) return { n: r.chance(0.5) ? r.list(r.int(1, 4), () => r.pick([2, 2, 3, 3, 5, 7])).reduce((a, b) => (a * b > 400 ? a : a * b), 1) : r.int(1, 400) }
    const root = Math.floor(Math.sqrt(n))
    return { n: primeUpTo(r.int(Math.ceil(root / 2) + 1, root)) * primeUpTo(root) }
  },
  worst: (n) => ({ n: primeUpTo(n) }),
  approaches: [{ code: { js: `
function primeFactors(n) {
  const primes = [];
  while (n % 2 === 0) { //@ first
    primes.push(2);              //@ twos
    n /= 2;                      //@ twos
  }
  for (let d = 3; d * d <= n; d += 2) { //@ first odd
    while (n % d === 0) {
      primes.push(d);            //@ split
      n /= d;                    //@ split
    }
  }
  if (n > 1) primes.push(n);     //@ last
  return primes;                 //@ end
}
` } }],
}
