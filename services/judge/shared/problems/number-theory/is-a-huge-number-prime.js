// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const TWELVE = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37]
const rest = (a, e, n) => { let out = 1n; a = BigInt(a) % n; for (e = BigInt(e); e > 0n; e >>= 1n) { if (e & 1n) out = (out * a) % n; a = (a * a) % n } return out }
const isPrime = (n) => {
  if (n < 2n) return false
  let odd = n - 1n, halvings = 0
  while (odd % 2n === 0n) { odd /= 2n; halvings++ }
  for (const p of TWELVE.map(BigInt)) {
    if (n % p === 0n) return n === p
    let x = rest(p, odd, n), fine = x === 1n || x === n - 1n
    for (let i = 1; i < halvings && !fine; i++) { x = (x * x) % n; fine = x === n - 1n }
    if (!fine) return false
  }
  return true
}
const primeUpTo = (n) => { let p = BigInt(n); while (p > 2n && !isPrime(p)) p--; return p }
export default {
  level: 'very hard',
  sections: ['numbers'],
  call: {
    name: 'isHugePrime',
    takes: { digits: { type: 'string', label: 'The number', least: 1, upTo: 18, most: 4, letters: '0-9', lettersSay: 'only digits from 0 to 9' } },
    gives: 'bool',
    valid: ({ digits }) => (digits.length > 1 && digits[0] === '0' ? 'Write the number without a 0 in front.' : undefined),
  },
  examples: [
    { in: { digits: '341' }, out: false, why: '341 is 11 · 31. It is known for passing a simpler test, which only looks at powers of 2.' },
    { in: { digits: '97' }, out: true, why: 'Neither 2, 3, 5 nor 7 divides 97, and 11 · 11 is larger already.' },
    { in: { digits: '1' }, out: false, why: 'A prime has to be larger than 1.' },
    { in: { digits: '561' }, out: false, why: '561 is 3 · 11 · 17. More than half of all bases see nothing wrong with it if you leave out the squares.' },
  ],
  cases: [
    { name: 'Zero', in: { digits: '0' } },
    { name: 'The only even prime', in: { digits: '2' } },
    { name: 'The 2 sees nothing here', in: { digits: '2047' } },
    { name: 'Nor here', in: { digits: '8321' } },
    { name: 'Two primes above 37', in: { digits: '1763' } },
    { name: 'It fools the 2, 3, 5 and 7', in: { digits: '3215031751' } },
    { name: 'A prime with ten digits', in: { digits: '1000000007' } },
    { name: 'The square of a prime', in: { digits: '999966000289' } },
    { name: 'A prime with twelve digits', in: { digits: '999999999961' } },
    { name: 'One of the twelve bases itself', in: { digits: '37' } },
  ],
  large: [1000000, 1000000000000, 1000000000000000000],
  random(r, n) {
    if (!n) return { digits: String(r.chance(0.4) ? primeUpTo(r.int(3, 9999)) : r.int(1, r.pick([60, 9999]))) }
    const root = Math.floor(Math.sqrt(n)), p = primeUpTo(r.int(Math.ceil(root * 0.7), root)), q = primeUpTo(r.int(Math.ceil(root * 0.7), root))
    return { digits: String(p * q) }
  },
  worst: (n) => ({ digits: String(primeUpTo(BigInt(n) - 1n)) }),
  approaches: [{ code: { js: `
function power(base, exponent, n) {
  let result = 1n;
  for (let e = exponent; e > 0n; e /= 2n) {
    if (e % 2n === 1n) result = result * base % n;
    base = base * base % n;
  }
  return result;
}

function isHugePrime(digits) {
  const n = BigInt(digits);
  if (n < 2n) return false;                  //@ small
  let odd = n - 1n, halvings = 0;            //@ halve
  while (odd % 2n === 0n) {
    odd /= 2n;
    halvings++;
  }

  function isWitness(base) {
    let x = power(base, odd, n);             //@ ask
    if (x === 1n || x === n - 1n) return false;
    for (let i = 1; i < halvings; i++) {
      x = x * x % n;                         //@ square
      if (x === n - 1n) return false;        //@ fits
    }
    return true;
  }

  for (const base of [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n]) {
    if (n % base === 0n) return n === base;  //@ divides
    if (isWitness(base)) return false;       //@ caught
  }
  return true;                               //@ end
}
` } }],
}
