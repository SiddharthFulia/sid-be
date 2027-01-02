// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOST = 999999999999989
const times = (a, b, p) => Number((BigInt(a) * BigInt(b)) % BigInt(p))
const power = (a, e, p) => { let out = 1n; const m = BigInt(p); let x = BigInt(a) % m; for (let k = BigInt(e); k > 0n; k >>= 1n) { if (k & 1n) out = (out * x) % m; x = (x * x) % m } return Number(out % m) }
const isPrime = (n) => {
  const small = [2, 3, 5, 7, 11, 13, 17, 19, 23]
  if (n < 2 || small.some((q) => n % q === 0)) return small.includes(n)
  let odd = n - 1, twos = 0
  while (odd % 2 === 0) { odd /= 2; twos++ }
  return small.every((b) => { let x = power(b, odd, n); if (x === 1 || x === n - 1) return true; for (let i = 1; i < twos; i++) { x = times(x, x, n); if (x === n - 1) return true } return false })
}
const primeUpTo = (n) => { let p = Math.max(2, n); while (!isPrime(p)) p--; return p }
const threeByFour = (n) => { let p = primeUpTo(n); while (p % 4 !== 3) p = primeUpTo(p - 1); return p }
const hasRoot = (a, p) => p === 2 || a === 0 || power(a, (p - 1) / 2, p) === 1
const squareOf = (x, p) => ({ p, rest: times(x % p, x % p, p) })
const smaller = (x, p) => Math.min(x % p, p - (x % p))
const about = (p) => {
  let odd = p - 1, twos = 0, z = 2
  while (odd % 2 === 0 && odd > 0) { odd /= 2; twos++ }
  if (p > 2) while (hasRoot(z, p)) z++
  const turn = p > 2 ? power(z, odd, p) : 1, circle = [1]
  while (circle.length < 2 ** Math.min(twos, 6)) circle.push(times(circle.at(-1), turn, p))
  return { odd, twos, z, turn, circle }
}
export default {
  level: 'hard',
  call: {
    name: 'numberBehind',
    takes: {
      p: { type: 'long', label: 'Prime number p', min: 2, max: MOST, most: 89 },
      rest: { type: 'long', label: 'What the square leaves', min: 0, max: MOST - 1, most: 88 },
    },
    gives: 'long',
    valid: ({ p, rest }) => (!isPrime(p) ? `${p} is not a prime number.` : rest >= p ? 'What is left has to be smaller than p.' : undefined),
  },
  examples: [
    { in: { p: 73, rest: 50 }, out: 14, why: '14 · 14 is 196, and that is 50 more than 2 · 73. The number 59 fits as well, but it is larger.' },
    { in: { p: 23, rest: 13 }, out: 6, why: '36 is 23 and 13 more. None of the squares 0, 1, 4, 9, 16 and 25 leaves 13.' },
    { in: { p: 11, rest: 7 }, out: -1, why: 'By 11 a square leaves 0, 1, 3, 4, 5 or 9. Nothing else ever comes up.' },
    { in: { p: 19, rest: 0 }, out: 0, why: '0 · 0 is 0. All other numbers that leave 0 are multiples of 19.' },
  ],
  hidden: [
    { name: 'The smallest prime', in: { p: 2, rest: 1 }, breaks: 'Looking for a number without a root. By 2 both 0 and 1 have one, so this search would never end.' },
    { name: 'Nothing is left', in: { p: 29, rest: 0 }, breaks: 'Calling 0 a number without a root. Its power with 14 is 0 and not 1, but 0 · 0 fits.', catches: ['Calls 0 a number without a root'] },
    { name: 'The last one that is tried', in: { p: 23, rest: 6 }, breaks: 'Returning 12, which fits as well. 11 · 11 is 121 and leaves 6 too, and it is the smaller one.', catches: ['Returns whichever root it finds', 'Only takes ordinary roots'] },
    { name: 'Mara has made a mistake', in: { p: 31, rest: 3 }, breaks: 'Trusting the power with (p + 1) / 4 without a test. It gives some number, but its square leaves 28.', catches: ['Never asks whether there is a root'] },
    { name: 'One correction', in: { p: 13, rest: 12 }, breaks: 'Using the rule for primes that leave 3 by 4. 13 leaves 1, and the first guess is wrong by a factor.', catches: ['Uses the rule for 3 by 4 always', 'Only takes ordinary roots'] },
    { name: 'Four corrections', in: { p: 97, rest: 70 }, breaks: 'Correcting a single time. 96 has five twos, and here each step removes only one of them.', catches: ['Corrects only once', 'Uses the rule for 3 by 4 always'] },
    { name: 'A circle with 256 places', in: { p: 257, rest: 136 }, breaks: 'Ending after the first correction, or taking the larger root at the end.', catches: ['Corrects only once'] },
    { name: 'All small numbers have a root', in: { p: 112434732901969, rest: 2319602497056 }, breaks: 'Looking for a number without a root in a short list like 2, 3, 5 and 7. By this prime 173 is the first one. Products get up to 29 digits on the way.', catches: ['Multiplies in plain numbers', 'Corrects only once', 'Uses the rule for 3 by 4 always'] },
    { name: 'Nothing is left of a huge prime', in: { p: MOST, rest: 0 }, breaks: 'Asking only whether the power leaves 1. For 0 it leaves 0, whatever the prime is, and still there is a root.', catches: ['Calls 0 a number without a root'] },
    { name: 'The largest prime, and no root', size: MOST, make: (r, n) => { const p = primeUpTo(n); let rest = p - 1; while (p > 2 && hasRoot(rest, p)) rest--; return { p, rest } }, want: () => -1, breaks: 'Trying all numbers, or correcting without an end. That there is no root has to be known before.', catches: ['try-them-all'] },
    { name: 'The largest numbers', size: MOST, make: (r, n) => { const p = primeUpTo(n); return { p, rest: p - 1 } }, want: ({ p }) => smaller(power(2, (p - 1) / 4, p), p), breaks: 'Squares of remainders with 30 digits. They fit neither into 64 bits nor exactly into a number of JavaScript.', catches: ['try-them-all', 'Multiplies in plain numbers', 'Uses the rule for 3 by 4 always'] },
    { name: 'One power is enough', size: 999999999999947, make: (r, n) => { const p = threeByFour(n); return squareOf(Math.floor(p * 0.48), p) }, want: ({ p }) => smaller(Math.floor(p * 0.48), p), breaks: 'Trying one number after the other. The root has 15 digits.', catches: ['try-them-all', 'Multiplies in plain numbers'] },
    { name: 'One power gives a wrong answer', size: 999999999999947, make: (r, n) => { const p = threeByFour(n); return { p, rest: p - 1 } }, want: () => -1, breaks: 'Returning the power with (p + 1) / 4 untested. Here it is 1 or -1 by p, and the square of both leaves 1.', catches: ['try-them-all', 'Never asks whether there is a root'] },
    { name: 'As many twos as possible', size: 474989023199233, make: (r, n) => { const p = [5, 17, 97, 257, 65537, 998244353, 474989023199233].filter((q) => q <= n).at(-1), { z, twos } = about(p); return squareOf(times(z, power(r.int(2, p - 1), 2 ** twos, p), p), p) }, breaks: 'Correcting once or twice. p - 1 is 27 times 44 twos, and this number needs 43 corrections.', catches: ['try-them-all', 'Corrects only once', 'Multiplies in plain numbers'] },
    { name: 'A large prime, by chance', size: MOST, make: 'random', breaks: 'Whatever goes wrong when the numbers get long.', catches: ['try-them-all'] },
  ],
  random: (r, n) => {
    const p = n ? primeUpTo(r.int(Math.ceil(n / 2), n)) : r.pick([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 53, 61, 73, 89])
    return n || r.chance(0.75) ? squareOf(r.int(Math.floor(p / 4), p - 1), p) : { p, rest: r.int(0, p - 1) }
  },
  worst: (n) => { const p = primeUpTo(n); return squareOf(p >> 1, p) },
  approaches: [{ code: { js: `
function power(x, e, m) {
  let result = 1n;
  for (; e > 0n; e /= 2n) {
    if (e % 2n === 1n) result = result * x % m;
    x = x * x % m;
  }
  return result;
}

function numberBehind(p, rest) {
  if (rest === 0 || p === 2) return rest;        //@ small
  const m = BigInt(p), a = BigInt(rest);
  if (power(a, (m - 1n) / 2n, m) !== 1n) {       //@ ask
    return -1;                                   //@ none
  }
  let odd = m - 1n, twos = 0;                    //@ split
  while (odd % 2n === 0n) {                      //@ split
    odd /= 2n;                                   //@ split
    twos++;                                      //@ split
  }
  let z = 2n;                                    //@ helper
  while (power(z, (m - 1n) / 2n, m) === 1n) z++; //@ helper
  const turn = power(z, odd, m);                 //@ turn
  let guess = power(a, (odd + 1n) / 2n, m);      //@ guess
  let error = power(a, odd, m);                  //@ guess
  while (error !== 1n) {
    let k = 0;                                   //@ count
    for (let e = error; e !== 1n; e = e * e % m) k++;   //@ count
    let fix = turn;                              //@ fix
    for (let i = k + 1; i < twos; i++) fix = fix * fix % m;   //@ fix
    guess = guess * fix % m;                     //@ correct
    error = error * fix % m * fix % m;           //@ correct
  }
  const other = m - guess;                       //@ end
  return Number(guess < other ? guess : other);  //@ end
}
` } }],
}
