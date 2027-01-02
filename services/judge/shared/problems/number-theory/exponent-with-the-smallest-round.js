// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const isPrime = (n) => { if (n < 2 || (n > 2 && n % 2 === 0)) return n === 2; for (let d = 3; d * d <= n; d += 2) if (n % d === 0) return false; return true }
const primeUpTo = (n) => { let p = Math.max(2, n); while (!isPrime(p)) p--; return p }
const largest = (list, n) => list.filter((p) => p <= n).at(-1)
export default {
  level: 'hard',
  call: {
    name: 'shufflesNeeded',
    takes: {
      p: { type: 'long', label: 'Prime number p', min: 2, max: 999999999989, most: 43 },
      a: { type: 'long', label: 'Factor a', min: 1, max: 999999999988, most: 42 },
    },
    gives: 'long[]',
    valid: ({ p, a }) => (!isPrime(p) ? `${p} is not a prime number.` : a >= p ? 'The factor a has to be smaller than p.' : undefined),
  },
  examples: [
    { in: { p: 13, a: 3 }, out: [3, 2], why: 'With the factor 3 the first card goes from 1 to 3, to 9 and with 27 back to 1. The factor 2 needs all 12 shuffles.' },
    { in: { p: 41, a: 10 }, out: [5, 6], why: '10 multiplied five times by itself is 100,000, one more than a multiple of 41. The factors 1 to 5 all take fewer than 40 shuffles, the 6 takes 40.' },
    { in: { p: 23, a: 5 }, out: [22, 5], why: 'The 5 itself is the smallest factor that needs all 22 shuffles.' },
    { in: { p: 2, a: 1 }, out: [1, 1], why: 'The deck is a single card. It is back after one shuffle, and more cannot be needed.' },
  ],
  hidden: [
    { name: 'Two cards', in: { p: 3, a: 2 }, breaks: 'Mixing up the two numbers, or returning a remainder. The factor 2 needs 2 shuffles and is the smallest that needs them.' },
    { name: 'The machine that does nothing', in: { p: 31, a: 1 }, breaks: 'Returning 30, because after that many shuffles the deck surely is in order. With the factor 1 it is after one.', catches: ['Always says p - 1'] },
    { name: 'The same prime again and again', in: { p: 17, a: 4 }, breaks: 'Dividing p - 1 by each of its primes only once. 16 is 2 · 2 · 2 · 2, and the round of 4 is 4, not 8.', catches: ['Divides by each prime once'] },
    { name: 'Forward and back', in: { p: 19, a: 18 }, breaks: 'Taking a 3 away only once. 18 is 2 · 3 · 3, and both threes have to go: the factor 18 is back after 2 shuffles.', catches: ['Divides by each prime once', 'Always says p - 1'] },
    { name: 'A divisor and its partner', in: { p: 61, a: 47 }, breaks: 'Going through the divisors of 60 in pairs. After 2 comes its partner 30, and there the deck is in order. But it was after 3.', catches: ['Takes the partner of a divisor too early'] },
    { name: 'Not every non-square will do', in: { p: 43, a: 11 }, breaks: 'Testing only half of p - 1. The factor 2 passes that, but its round closes after 14 of the 42 shuffles.', catches: ['Tests only half of p - 1'] },
    { name: 'A factor that takes its time', in: { p: 109, a: 64 }, breaks: 'Testing only half of p - 1. It finds the 2, and the 2 needs 36 shuffles. The first one with all 108 is 6.', catches: ['Tests only half of p - 1', 'Divides by each prime once'] },
    { name: 'Thirty factors fail', in: { p: 5881, a: 7 }, breaks: 'Giving up the search after a few factors, or testing only the half. 11 passes that test, but 31 is the first right one.', catches: ['Tests only half of p - 1'] },
    { name: 'Many twos in p - 1', size: 206158430209, make: (r, n) => { const p = largest([5, 17, 257, 65537, 206158430209], n); return { p, a: 81 % p } }, want: () => [2147483648, 22], breaks: 'Dividing by each prime once. p - 1 is 3 times 36 twos, and five of these twos and the 3 have to go.', catches: ['card-by-card', 'Divides by each prime once', 'Multiplies in plain numbers'] },
    { name: 'A factor that hides well', size: 108709927561, make: (r, n) => ({ p: largest([5, 41, 5881, 110881, 108709927561], n), a: 2 }), want: () => [301972021, 229], breaks: 'Following a card for each factor. 228 factors fail here, and the first right one goes through almost 109 billion places.', catches: ['card-by-card', 'Tests only half of p - 1', 'Multiplies in plain numbers'] },
    { name: 'As many divisors as possible', size: 838053216001, make: (r, n) => ({ p: primeUpTo(n), a: 2 }), want: () => [69837768000, 31], breaks: 'Following the cards, and products that lose their last digits. p - 1 has 5,760 divisors, but only eight primes.', catches: ['card-by-card', 'Multiplies in plain numbers'] },
    { name: 'Hardly any divisors', size: 1000000000000, make: (r, n) => { let p = primeUpTo(n); while (!isPrime((p - 1) / 2)) p = primeUpTo(p - 1); return { p, a: 4 } }, want: () => [499999999979, 7], breaks: 'A loop that looks for the primes of p - 1 beyond the root. Here p - 1 is 2 times a prime with 12 digits.', catches: ['card-by-card', 'Always says p - 1'] },
    { name: 'The largest prime', size: 1000000000000, make: (r, n) => { const p = primeUpTo(n); return { p, a: p - 1 } }, want: () => [2, 2], breaks: 'Squares with 24 digits. They fit neither into 64 bits nor exactly into a number of JavaScript.', catches: ['card-by-card', 'Multiplies in plain numbers'] },
    { name: 'A large deck, by chance', size: 1000000000000, make: 'random', breaks: 'Following the cards. Hundreds of billions of shuffles take hours.', catches: ['card-by-card'] },
  ],
  random: (r, size) => { const p = size ? primeUpTo(r.int(Math.ceil(size / 2), size)) : r.pick([3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43]); return { p, a: r.int(1, p - 1) } },
  worst: (n) => ({ p: primeUpTo(n), a: 2 }),
  approaches: [{ code: { js: `
function isBack(factor, exponent, p) {
  let place = 1n, x = BigInt(factor);
  const m = BigInt(p);
  for (let e = exponent; e > 0; e = Math.floor(e / 2)) {
    if (e % 2 === 1) place = place * x % m;
    x = x * x % m;
  }
  return place === 1n;
}

function shufflesNeeded(p, a) {
  const primes = [];                         //@ primes
  let rest = p - 1;                          //@ primes
  for (let q = 2; q * q <= rest; q++) {
    if (rest % q !== 0) continue;
    primes.push(q);                          //@ primes
    while (rest % q === 0) rest /= q;        //@ primes
  }
  if (rest > 1) primes.push(rest);           //@ primes

  let rounds = p - 1;                        //@ begin
  for (const q of primes) {
    while (rounds % q === 0 && isBack(a, rounds / q, p)) {   //@ test
      rounds /= q;                           //@ shorter
    }
  }
  let best = 1;                              //@ search
  while (primes.some((q) => isBack(best, (p - 1) / q, p))) {   //@ ask
    best++;                                  //@ next
  }
  return [rounds, best];                     //@ end
}
` } }],
}
