// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const isPrime = (n) => { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true }
export default {
  level: 'easy',
  call: {
    name: 'partners',
    takes: { m: { type: 'int', label: 'Divide by m', min: 2, max: 2000, most: 13 } },
    gives: 'int[]',
  },
  examples: [
    { in: { m: 9 }, out: [1, 5, 0, 7, 2, 0, 4, 8], why: '2 · 5 is 10 and leaves 1, and so does 4 · 7 = 28. 1 and 8 are their own partners, as 8 · 8 is 64. The multiples of 3 only leave 0, 3 and 6.' },
    { in: { m: 11 }, out: [1, 6, 4, 3, 9, 2, 8, 7, 5, 10], why: '11 is a prime number, and everybody has a partner.' },
    { in: { m: 2 }, out: [1], why: 'The club has a single member, and 1 · 1 leaves 1.' },
  ],
  hidden: [
    { name: 'Two members', in: { m: 3 }, breaks: 'Looking for a partner only among the others. 2 · 2 is 4, so the 2 is its own partner.', catches: ['Nobody can be their own partner'] },
    { name: 'Nobody but themselves', in: { m: 24 }, breaks: 'Leaving out the number itself. Here all eight members with a partner are their own.', catches: ['Nobody can be their own partner'] },
    { name: 'A power of two', in: { m: 16 }, breaks: 'Using the rule for primes. By 16 only the odd numbers have a partner.', catches: ['Uses the rule for primes'] },
    { name: 'A product far beyond m', in: { m: 23 }, breaks: 'Looking only for products that are m + 1. The 9 needs 18, and 9 · 18 is 162.', catches: ['Expects a product of m + 1'] },
    { name: 'Two different primes', in: { m: 35 }, breaks: 'Giving partners to multiples of 5 or 7. What they leave is always a multiple of 5 or 7 too.', catches: ['Uses the rule for primes', 'Tells only the smaller one'] },
    { name: 'The largest prime', size: 1999, make: (r, n) => { let p = Math.max(3, n); while (!isPrime(p)) p--; return { m: p } }, breaks: 'Partners below 0, which a method with subtractions can return. All of them have to be from 1 to m - 1.', catches: ['Returns partners below 0', 'Tells only the smaller one'] },
    { name: 'The square of a prime', size: 1849, make: (r, n) => { let p = Math.max(2, Math.floor(Math.sqrt(n))); while (!isPrime(p)) p--; return { m: p * p } }, breaks: 'Taking a square of a prime for a prime. The multiples of 43 have no partner.', catches: ['Uses the rule for primes', 'Returns partners below 0'] },
    { name: 'Largest size', size: 2000, make: (r, n) => ({ m: n }), breaks: 'Three loops inside each other, or a search that is not ended when nothing is found.', catches: ['Returns partners below 0', 'Expects a product of m + 1'] },
    { name: 'By chance', size: 2000, make: 'random', breaks: 'Any rule that only holds for some m.', catches: ['Expects a product of m + 1'] },
  ],
  random: (r, size) => ({ m: size ? r.int(Math.max(2, Math.ceil(size / 2)), Math.max(2, size)) : r.int(2, 13) }),
  worst: (n) => ({ m: Math.max(2, n) }),
  approaches: [{ code: { js: `
function partnerOf(a, m) {
  let other = m, rest = a, before = 0, times = 1;   //@ start
  while (rest !== 0) {
    const q = Math.floor(other / rest);      //@ divide
    [other, rest] = [rest, other - q * rest];   //@ next
    [before, times] = [times, before - q * times];   //@ next
  }
  return other === 1 ? (before % m + m) % m : 0;   //@ result
}

function partners(m) {
  const list = [];
  for (let a = 1; a < m; a++) list.push(partnerOf(a, m));
  return list;                               //@ end
}
` } }],
}
