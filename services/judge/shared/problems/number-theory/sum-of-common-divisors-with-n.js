// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const isPrime = (n) => { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true }
const primeUpTo = (n) => { let p = Math.max(2, n); while (!isPrime(p)) p--; return p }
export default {
  level: 'hard',
  sections: ['numbers'],
  call: {
    name: 'ballsNeeded',
    takes: { n: { type: 'long', label: 'Children in the circle', min: 1, max: 1000000000000, most: 36 } },
    gives: 'long',
  },
  examples: [
    { in: { n: 12 }, out: 40, why: 'The rounds need 1, 2, 3, 4, 1, 6, 1, 4, 3, 2, 1 and 12 balls. Together that is 40.' },
    { in: { n: 7 }, out: 13, why: '7 is a prime, so in the rounds 1 to 6 one ball reaches everybody. The last round needs 7.' },
    { in: { n: 16 }, out: 48, why: 'Eight rounds need 1 ball, four need 2, two need 4, one needs 8 and the last one 16. Each of the first four groups makes 8 balls.' },
    { in: { n: 1 }, out: 1, why: 'There is one round and one child, and it throws to itself.' },
  ],
  hidden: [
    { name: 'Two children', in: { n: 2 }, breaks: 'Forgetting the prime that remains when its square is larger than n. Then the sum for 2 stays 1.', catches: ['Forgets the prime that remains'] },
    { name: 'The square of a prime', in: { n: 49 }, breaks: 'Multiplying the value of 7 by itself. 13 · 13 is 169, but 49 children need 133 balls.', catches: ['Treats a power like single primes', 'Counts the root of a square twice'] },
    { name: 'Nothing but twos', in: { n: 1024 }, breaks: 'Treating each of the ten twos as a prime of its own. 3 multiplied ten times gives 59,049 instead of 6,144.', catches: ['Treats a power like single primes'] },
    { name: 'Three different primes', in: { n: 105 }, breaks: 'Counting every multiple of d for the divisor d. Round 15 is a multiple of 3 and 5 too, but it needs only its 15 balls.', catches: ['Counts every multiple'] },
    { name: 'A square with many divisors', in: { n: 3600 }, breaks: 'Taking the divisor 60 twice, once for itself and once as the partner of itself.', catches: ['Counts the root of a square twice'] },
    { name: 'A large prime at the end', in: { n: 1994 }, breaks: 'Stopping at the root of n and losing what is left. 1994 is 2 · 997, and 997 is never met on the way.', catches: ['Forgets the prime that remains'] },
    { name: 'One short of a hundred thousand', in: { n: 99999 }, breaks: 'Adding up the divisors, each of them once. Most of the 12 divisors belong to many rounds, the 1 alone to 64,800.', catches: ['Adds up each divisor once'] },
    { name: 'The largest circle', size: 1000000000000, make: (r, n) => ({ n }), breaks: 'Going through all rounds. A trillion common divisors take hours.', catches: ['every-round', 'Treats a power like single primes', 'Counts the root of a square twice'] },
    { name: 'The largest prime', size: 1000000000000, make: (r, n) => ({ n: primeUpTo(n) }), want: ({ n }) => 2 * n - 1, breaks: 'Looking for divisors beyond the root. A prime has none there, and the search would go on for a trillion steps.', catches: ['every-round', 'Forgets the prime that remains'] },
    { name: 'The square of a large prime', size: 1000000000000, make: (r, n) => ({ n: primeUpTo(Math.floor(Math.sqrt(n))) ** 2 }), want: ({ n }) => { const p = Math.round(Math.sqrt(n)); return p * (3 * p - 2) }, breaks: 'Ending the loop one number too early. The only prime is the root itself, 999,983.', catches: ['every-round', 'Counts the root of a square twice', 'Treats a power like single primes'] },
    { name: 'As many divisors as possible', size: 963761198400, make: (r, n) => ({ n }), breaks: 'Keeping the sum in 32 bits. With 6,720 divisors it is almost 2,000 times as large as n.', catches: ['every-round', 'Counts every multiple', 'Adds up each divisor once'] },
    { name: 'A large circle, by chance', size: 1000000000000, make: 'random', breaks: 'Whatever goes wrong only with several primes at once, and every loop over all rounds.', catches: ['every-round'] },
  ],
  random: (r, size) => ({ n: size ? r.int(Math.ceil(size / 2), size) : r.int(1, 36) }),
  worst: (n) => ({ n: primeUpTo(n) }),
  approaches: [{ code: { js: `
function ballsNeeded(n) {
  let total = 1;                             //@ begin
  for (let p = 2; p * p <= n; p++) {
    if (n % p !== 0) continue;
    let full = 1, times = 0;                 //@ split
    while (n % p === 0) {
      n /= p;                                //@ split
      full *= p;                             //@ split
      times++;                               //@ split
    }
    total *= times * (full - full / p) + full;   //@ times
  }
  if (n > 1) total *= 2 * n - 1;             //@ last
  return total;                              //@ end
}
` } }],
}
