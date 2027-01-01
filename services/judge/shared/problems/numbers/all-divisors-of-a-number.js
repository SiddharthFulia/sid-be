// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const isPrime = (n) => { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true }
const primeUpTo = (n) => { while (n > 2 && !isPrime(n)) n--; return Math.max(n, 1) }
export default {
  level: 'easy',
  sections: ['number-theory'],
  call: {
    name: 'allDivisors',
    takes: { n: { type: 'long', label: 'Number of chairs', min: 1, max: 1000000000000, most: 400 } },
    gives: 'long[]',
  },
  examples: [
    { in: { n: 100 }, out: [1, 2, 4, 5, 10, 20, 25, 50, 100], why: '9 lengths work. The 10 stands in the list once, although ten rows of ten use it twice.' },
    { in: { n: 28 }, out: [1, 2, 4, 7, 14, 28], why: 'One long row, 28 rows with one chair, and everything in between that comes out even.' },
    { in: { n: 13 }, out: [1, 13], why: '13 is prime, so there is only one long row or 13 single chairs.' },
    { in: { n: 1 }, out: [1], why: 'One chair, one row. Here 1 and n are the same number.' },
  ],
  cases: [
    { name: 'The smallest prime', in: { n: 2 } },
    { name: 'A small square', in: { n: 9 } },
    { name: 'Two neighbours multiplied', in: { n: 342 } },
    { name: 'Square of a prime', in: { n: 10201 } },
    { name: 'A power of two', in: { n: 65536 } },
    { name: 'Very many divisors', in: { n: 720720 } },
    { name: 'A prime near a million', in: { n: 999983 } },
  ],
  large: [1000000, 963761198400, 1000000000000],
  random: (r, n) => ({ n: n ?? (r.chance(0.3) ? r.int(1, 20) ** 2 : r.int(1, 400)) }),
  worst: (n) => ({ n: primeUpTo(n) }),
  approaches: [{ code: { js: `
function allDivisors(n) {
  const found = [1];                     //@ begin
  for (let d = 2; d * d <= n; d++) {     //@ try
    const old = found.length;
    for (let power = d; n % d === 0; power *= d) { //@ divides
      n /= d;                            //@ grow
      for (let i = 0; i < old; i++) found.push(found[i] * power);   //@ grow
    }
  }
  if (n > 1) found.push(...found.map((x) => x * n));   //@ last
  return found.sort((a, b) => a - b);    //@ end
}
` } }],
}
