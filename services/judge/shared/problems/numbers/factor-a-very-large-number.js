// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const BASES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37]
const power = (b, e, n) => { let x = 1n; for (b %= n; e; e >>= 1n) { if (e & 1n) x = x * b % n; b = b * b % n } return x }
const isPrime = (n) => {
  if (n < 2n) return false
  for (const p of BASES) if (n % BigInt(p) === 0n) return n === BigInt(p)
  let odd = n - 1n, s = 0
  while (odd % 2n === 0n) { odd /= 2n; s++ }
  return BASES.every((p) => { let x = power(BigInt(p), odd, n); for (let i = 0; i < s; i++) { if (x === n - 1n || (!i && x === 1n)) return true; x = x * x % n } return false })
}
const primeUpTo = (n) => { let p = BigInt(n); while (!isPrime(p)) p--; return p }
const rootOf = (n) => Math.max(2, Math.floor(Math.sqrt(n)))
const TEST = `
const BASES = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n];

function isPrime(n) {
  let odd = n - 1n, s = 0;
  while (odd % 2n === 0n) {
    odd /= 2n;
    s++;
  }
  return BASES.every((base) => {
    let x = 1n;
    for (let b = base, e = odd; e > 0n; e /= 2n) {
      if (e % 2n === 1n) x = x * b % n;
      b = b * b % n;
    }
    if (x === 1n) return true;
    for (let i = 0; i < s; i++) {
      if (x === n - 1n) return true;
      x = x * x % n;
    }
    return false;
  });
}
`
const WALK = `
function divisorOf(n) {
  const common = (a, b) => {
    while (b > 0n) [a, b] = [b, a % b];
    return a;
  };
  for (let c = 1n; ; c++) {
    let post = 2n, runner = 2n;          //@ start
    let product = 1n, next = 1n;         //@ start
    for (let length = 1; next > 0n; length *= 2) {
      for (let i = 0; i < length; i++) {
        runner = (runner * runner + c) % n;   //@ run
        next = product * (runner > post ? runner - post : post - runner) % n;   //@ run
        if (next === 0n) break;
        product = next;
      }
      const g = common(product, n);      //@ check
      if (g > 1n) return g;              //@ found
      post = runner;                     //@ post
    }
  }
}
`
const SPLIT = `
function primeFactors(digits) {
  let n = BigInt(digits);
  const found = [], parts = [];
  for (const p of BASES) {
    while (n % p === 0n) {
      found.push(p);                     //@ small
      n /= p;                            //@ small
    }
  }
  if (n > 1n) parts.push(n);
  while (parts.length) {
    const m = parts.pop();
    if (isPrime(m)) {                    //@ test
      found.push(m);                     //@ prime
    } else {
      const d = divisorOf(m);
      parts.push(d, m / d);              //@ split
    }
  }
  return found.sort((a, b) => (a < b ? -1 : 1)).map(String);   //@ end
}
`
export default {
  level: 'very hard',
  sections: ['number-theory', 'linked-lists'],
  call: {
    name: 'primeFactors',
    takes: { digits: { type: 'string', label: 'The number on the safe', least: 1, upTo: 19, most: 6, letters: '0-9', lettersSay: 'only digits from 0 to 9' } },
    gives: 'string[]',
    valid: ({ digits }) => (digits[0] === '0' ? 'Write a number from 1 on, without a 0 in front.' : BigInt(digits) > 9n * 10n ** 18n ? 'The number is at most 9,000,000,000,000,000,000.' : undefined),
  },
  examples: [
    { in: { digits: '18644' }, out: ['2', '2', '59', '79'], why: '18,644 is 2 · 2 · 4,661, and 4,661 is 59 · 79. The 2 has to be dialled twice.' },
    { in: { digits: '5041' }, out: ['71', '71'], why: '71 · 71 is 5,041. It is the square of a prime, so the code has the same number twice.' },
    { in: { digits: '1129' }, out: ['1129'], why: 'No number from 2 to 33 divides 1,129, and 34 · 34 is larger already. So it is a prime.' },
    { in: { digits: '1' }, out: [], why: 'Nothing has to be dialled.' },
  ],
  hidden: [
    { name: 'The smallest square', in: { digits: '4' }, breaks: 'Ending just before the root. 2 · 2 is not below 4, and the 4 itself would go into the code.', catches: ['Stops one before the root'] },
    { name: 'Four primes, two lengths', in: { digits: '1430' }, breaks: 'Sorting texts. 1,430 is 2 · 5 · 11 · 13, and as texts 11 and 13 come before the 2.', catches: ['Sorts as text'] },
    { name: 'Three primes with two digits', in: { digits: '82861' }, breaks: 'Splitting one time and believing that both parts are primes. 82,861 is 41 · 43 · 47.', catches: ['Splits only once', 'Forgets what is left'] },
    { name: '2, 7 and 61 take it for a prime', in: { digits: '4759123141' }, breaks: 'Testing with the three bases that are enough for 32 bits. 48,781 · 97,561 behaves like a prime with all of them.', catches: ['Tests with the 2 alone'] },
    { name: 'A square that looks like a prime', in: { digits: '1194649' }, breaks: 'The same test on a square. 1,093 · 1,093 passes it with the base 2, and only a second base shows the truth.', catches: ['Tests with the 2 alone', 'Stops one before the root'] },
    { name: 'All primes up to 31 take it for a prime', in: { digits: '3825123056546413051' }, breaks: 'Stopping the test one base too early. This number is 149,491 · 747,451 · 34,233,211, and of the primes up to 37 only the 37 itself notices it.', catches: ['Tests with the 2 alone', 'Splits only once'] },
    { name: 'Two primes just above a million', in: { digits: '1000036000099' }, breaks: 'Trying divisors up to a fixed limit. Both factors, 1,000,003 and 1,000,033, are above a million.', catches: ['Tries divisors only up to a million'] },
    { name: 'The same prime very often', in: { digits: '450283905890997363' }, breaks: 'Reading the digits into a decimal number. 3 to the power of 37 is odd, and a decimal number rounds it to an even one.', catches: ['Works with decimal numbers', 'Each prime only once'] },
    { name: 'The largest prime', size: 9000000000000000000, make: 'worst', breaks: 'Looking for a divisor of a number that has none. That takes three billion divisions, and a test for primes sees it at once.', catches: ['divide-by-everything'] },
    { name: 'Two primes of equal size', size: 9000000000000000000, make: (r, n) => { const p = primeUpTo(rootOf(n)), q = p > 2n ? primeUpTo(p - 1n) : p; return { digits: String(p * q) } }, want: ({ digits }) => (digits === '8999999118000015833' ? ['2999999777', '2999999929'] : undefined), breaks: 'Dividing by everything up to the root. The smaller factor is 2,999,999,777, and nothing below it divides the number.', catches: ['divide-by-everything', 'Tries divisors only up to a million', 'Works with decimal numbers'] },
    { name: 'The square of a large prime', size: 9000000000000000000, make: (r, n) => ({ digits: String(primeUpTo(rootOf(n)) ** 2n) }), want: ({ digits }) => (digits === '8999999574000005041' ? ['2999999929', '2999999929'] : undefined), breaks: 'Two walkers that meet before a divisor was seen. And dividing up to the root, as the root is the only divisor.', catches: ['divide-by-everything', 'Tries divisors only up to a million'] },
    { name: 'A large prime behind a 2', size: 9000000000000000000, make: (r, n) => ({ digits: String(2n * primeUpTo(Math.max(2, Math.floor(n / 2)))) }), breaks: 'Believing that a small factor makes it quick. What is left is a prime with 19 digits, and dividing does not notice that.', catches: ['divide-by-everything'] },
    { name: 'Three primes with seven digits', size: 9000000000000000000, make: (r, n) => { const p = primeUpTo(Math.max(5, Math.floor(Math.cbrt(n)))), q = primeUpTo(p - 1n), s = primeUpTo(q - 1n); return { digits: String(p * (q > 2n ? q * s : 1n)) } }, breaks: 'Taking the first two parts as the result. One of them still is a product of two primes.', catches: ['Splits only once', 'Works with decimal numbers'] },
    { name: 'Two large primes, by chance', size: 9000000000000000000, make: 'random', breaks: 'Every way that needs as many steps as the smaller factor is large.', catches: ['divide-by-everything', 'Tries divisors only up to a million'] },
  ],
  random: (r, size) => {
    if (!size) { let n = r.int(1, 60); for (let i = 0; i < 2; i++) n *= r.pick([1, 2, 3, 7, 41, 43, 53, 61, 67, 89]); return { digits: String(n) } }
    const root = rootOf(size), low = Math.max(2, Math.ceil(root * 0.7))
    return { digits: String(primeUpTo(r.int(low, root)) * primeUpTo(r.int(low, root))) }
  },
  worst: (n) => ({ digits: String(primeUpTo(BigInt(n) - 1n)) }),
  approaches: [{ code: { js: TEST + WALK + SPLIT } }],
}
