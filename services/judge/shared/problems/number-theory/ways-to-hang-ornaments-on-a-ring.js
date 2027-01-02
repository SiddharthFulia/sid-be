// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const P = 1000003
const isPrime = (n) => { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true }
const primeUpTo = (n) => { let p = Math.max(2, n); while (!isPrime(p)) p--; return p }
export default {
  level: 'very hard',
  sections: ['numbers', 'dp-advanced'],
  call: {
    name: 'waysToHang',
    takes: {
      n: { type: 'int', label: 'Places n', min: 1, max: 1000000000, most: 12 },
      k: { type: 'int', label: 'Colours k', min: 1, max: 1000000000, most: 6 },
    },
    gives: 'int[]',
  },
  examples: [
    { in: { n: 6, k: 3 }, out: [130, 92], why: 'Of the 729 ways to fill the places, 130 are different after turning. Among them are 38 pairs like AABCCC and AACCCB, mirror images of each other that no turn makes equal. So 92 remain.' },
    { in: { n: 7, k: 2 }, out: [20, 18], why: 'There are 2 patterns in one colour. The other 126 fillings form groups of seven, which makes 18 more. Two pairs are mirror images, so the second count is 18.' },
    { in: { n: 9, k: 6 }, out: [119793, 563786], why: 'With turns only there are 1,119,796 patterns. That is 119,793 more than the prime.' },
  ],
  hidden: [
    { name: 'One place, one colour', in: { n: 1, k: 1 }, breaks: 'A mirror line on a ring with a single place. There is one pattern in both counts.' },
    { name: 'Two places', in: { n: 2, k: 5 }, breaks: 'Counting AB and BA twice. There are 15 patterns, and mirroring joins no more of them.', catches: ['Divides all fillings by n', 'Mirrors an even ring like an odd one'] },
    { name: 'Four places, five colours', in: { n: 4, k: 5 }, breaks: 'Giving each divisor the number of turns that belongs to another one. Two turns have one loop here, one has two and one has four.', catches: ['Mixes up a divisor and its partner', 'Counts each divisor once', 'Mirrors an even ring like an odd one'] },
    { name: 'A prime number of places', in: { n: 7, k: 4 }, breaks: 'Dividing 4 to the power of 7 by 7. The four patterns in one colour are groups of their own.', catches: ['Divides all fillings by n', 'Counts each divisor once'] },
    { name: 'The square of a prime', in: { n: 9, k: 2 }, breaks: 'Forgetting that two turns have three loops, and six turns only one.', catches: ['Mixes up a divisor and its partner', 'Divides all fillings by n'] },
    { name: 'Large and with many divisors', size: 735134400, make: (r, n) => ({ n, k: r.int(2, 1000000000) }), breaks: 'Trying all turns. This number has 1,344 divisors, the most of all below a billion.', catches: ['turn-by-turn', 'Mixes up a divisor and its partner'] },
    { name: 'The places are a multiple of the prime', size: 999002997, make: (r, n) => ({ n: n < P ? n : n - (n % P), k: 1000000000 }), want: ({ n }) => (n === 999002997 ? [255160, 490382] : undefined), breaks: 'Dividing by n with its partner. n is 999 times the prime, so it leaves 0 and has none.', catches: ['turn-by-turn', 'Divides by n with its partner'] },
    { name: 'The prime 720 times', size: 720002160, make: (r, n) => ({ n: n < P ? n : n - (n % P), k: r.int(2, 1000000000) }), breaks: 'The same trap with an even number of places, and with 60 divisors.', catches: ['turn-by-turn', 'Divides by n with its partner', 'Mirrors an even ring like an odd one'] },
    { name: 'Places and colours are both a multiple', size: 500001500, make: (r, n) => ({ n: n < P ? n : n - (n % P), k: 999 * P }), breaks: 'Shortening the colours to 0 at once. They are a multiple of the prime, but so is n, and the counts are not 0.', catches: ['turn-by-turn', 'Divides by n with its partner'] },
    { name: 'The largest prime below a billion', size: 1000000000, make: (r, n) => ({ n: primeUpTo(n), k: r.int(2, 1000000000) }), breaks: 'Going through all turns. All but one of them have a single loop.', catches: ['turn-by-turn', 'Divides all fillings by n'] },
    { name: 'The square of a large prime', size: 1000000000, make: (r, n) => { const p = primeUpTo(Math.floor(Math.sqrt(n))); return { n: p * p, k: r.int(2, 1000000000) } }, breaks: 'Taking the root twice as a divisor.', catches: ['turn-by-turn', 'Counts each divisor once'] },
    { name: 'Everything at the limit', size: 1000000000, make: (r, n) => ({ n, k: 1000000000 }), want: ({ n }) => (n === 1000000000 ? [365947, 585524] : undefined), breaks: 'Products with 31 digits, which do not fit into 64 bits.', catches: ['turn-by-turn', 'Mirrors an even ring like an odd one'] },
  ],
  random: (r, size) => (size ? { n: r.int(Math.ceil(size / 2), size), k: r.int(1, 1000000000) } : { n: r.int(1, 12), k: r.int(1, 6) }),
  worst: (n) => ({ n: Math.max(1, n), k: 3 }),
  approaches: [{ code: { js: `
const P = 1000003, HALF = 500002;

function power(base, exponent, m) {
  let result = 1n, x = BigInt(base) % m;
  for (let e = exponent; e > 0; e = Math.floor(e / 2)) {
    if (e % 2 === 1) result = result * x % m;
    x = x * x % m;
  }
  return result;
}

function withMirrors(n, k, turned) {
  let flips = Number(power(k, Math.floor((n + 1) / 2), BigInt(P)));   //@ mirror
  if (n % 2 === 0) flips = flips * ((1 + k) % P) % P * HALF % P;   //@ even
  return (turned + flips) * HALF % P;        //@ both
}

function primesOf(n) {
  const primes = [];                         //@ primes
  let rest = n;                              //@ primes
  for (let q = 2; q * q <= rest; q++) {
    if (rest % q !== 0) continue;
    primes.push(q);                          //@ primes
    while (rest % q === 0) rest /= q;        //@ primes
  }
  if (rest > 1) primes.push(rest);           //@ primes
  return primes;                             //@ primes
}

function waysToHang(n, k) {
  const m = BigInt(P * n), primes = primesOf(n);
  let total = 0n;
  const add = (d) => {
    let turns = n / d;                       //@ share
    for (const p of primes) {
      if (n / d % p === 0) turns -= turns / p;   //@ free
    }
    total += BigInt(turns) * power(k, d, m); //@ add
  };
  for (let d = 1; d * d <= n; d++) {
    if (n % d !== 0) continue;
    add(d);
    if (d * d !== n) add(n / d);
  }
  const turned = Number(total % m) / n;      //@ turned
  return [turned, withMirrors(n, k, turned)];   //@ end
}
` } }],
}
