// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function primesOf(x) {
  const out = []
  for (let d = 2; d * d <= x; d++) while (x % d === 0) { out.push(d); x /= d }
  return x > 1 ? [...out, x] : out
}
const oddPrimes = (x) => { const all = primesOf(x); return [...new Set(all)].filter((p) => all.filter((q) => q === p).length % 2) }
const SMALL = range(2, 100).filter((x) => primesOf(x).length === 1)
function countWithBits(factors) {
  const seen = new Map([[0, 1]]), known = new Map()
  let odd = 0, count = 0
  for (const x of factors) {
    if (!known.has(x)) known.set(x, oddPrimes(x).reduce((bits, p) => bits | (1 << SMALL.indexOf(p)), 0))
    odd ^= known.get(x)
    count += seen.get(odd) ?? 0
    seen.set(odd, (seen.get(odd) ?? 0) + 1)
  }
  return count
}
const pairsAmong = (k) => (k * (k - 1)) / 2
export default {
  level: 'hard',
  sections: ['number-theory', 'arrays'],
  call: {
    name: 'squareStretches',
    takes: { factors: { type: 'int[]', label: 'Factors of the machines', min: 1, max: 1000000, least: 1, upTo: 100000, most: 7 } },
    gives: 'long',
  },
  examples: [
    { in: { factors: [3, 12, 2, 10, 5, 4] }, out: 6, why: '4 alone, 3 · 12 = 36, 2 · 10 · 5 = 100, 2 · 10 · 5 · 4 = 400, 3 · 12 · 2 · 10 · 5 = 3,600, and all six machines with 14,400.' },
    { in: { factors: [1, 1] }, out: 3, why: 'Both machines alone and the two together. The product is 1 each time, and 1 is a square number.' },
    { in: { factors: [8, 2, 9973] }, out: 1, why: 'Only 8 · 2 = 16. The prime 9,973 comes just once, so no product with it can be a square.' },
  ],
  hidden: [
    { name: 'A single 1', in: { factors: [1] }, breaks: 'Asking for a prime that comes twice. 1 has no primes at all, and it is the square of 1.', catches: ['Does not take 1 for a square'] },
    { name: 'A prime twice in one factor', in: { factors: [18, 2] }, breaks: 'Taking each prime of a factor once. 18 holds the 3 twice, and 18 · 2 = 36 is a square.', catches: ['Takes each prime of a factor only once'] },
    { name: 'The whole row', in: { factors: [5, 3, 15] }, breaks: 'Forgetting the place in front of the first machine. Only all three together make a square, 225.', catches: ['Forgets the empty beginning'] },
    { name: 'Two, five and seven', in: { factors: [2, 5, 7] }, breaks: 'Joining the primes themselves with XOR. 2, 5 and 7 cancel out to 0, but 70 is no square.', catches: ['Joins the primes themselves'] },
    { name: 'Two, 17 and 19', in: { factors: [34, 19] }, breaks: 'Joining the primes themselves with XOR. 2, 17 and 19 cancel out to 0, but 646 is no square.', catches: ['Joins the primes themselves'] },
    { name: 'Four odd primes', in: { factors: [15, 143] }, breaks: 'Adding up or joining small numbers. 3 and 5 give the same XOR as 11 and 13, and 2,145 is no square.', catches: ['Joins the primes themselves'] },
    { name: 'Six large primes', in: { factors: [999983, 999979, 999961, 999959, 999953, 999931] }, breaks: 'Multiplying and taking the root. The product has 36 digits, and rounded to 16 of them it looks like a square.', catches: ['Multiplies and takes the root'] },
    { name: 'Six primes of four digits', in: { factors: [9931, 9871, 9643, 9833, 9679, 9829] }, breaks: 'Trusting a rounded root. The product has 24 digits, and its root seems to be a whole number.', catches: ['Multiplies and takes the root'] },
    { name: 'The largest factor', in: { factors: [1000000, 999999, 111111] }, breaks: 'A table that ends one number too early. 1,000,000 is 1,000 times 1,000, and 999,999 is 9 times 111,111.' },
    { name: 'Two hundred factors', size: 200, make: (r, n) => ({ factors: r.list(n, () => r.int(500000, 1000000)) }), breaks: 'Multiplying at all. The product of the whole row has more than a thousand digits.', catches: ['Multiplies and takes the root'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Going on to the end of the row from every machine, also when a prime without a partner is in it for good.', catches: ['every-start'] },
    { name: 'Largest size, only small primes', size: 100000, make: (r, n) => ({ factors: r.list(n, () => (r.chance(0.2) ? r.pick([510510, 570570, 690690, 746130, 870870, 881790, 903210, 930930]) : r.int(1, 40))) }), want: ({ factors }) => countWithBits(factors), breaks: 'Hoping that a prime is soon without a partner. Small primes come back again and again.', catches: ['every-start', 'give-up-early'] },
    { name: 'Largest size, all 1', size: 100000, make: (r, n) => ({ factors: Array(n).fill(1) }), want: ({ factors }) => pairsAmong(factors.length + 1), breaks: 'Counting in 32 bits. All 5,000,050,000 stretches have the product 1.', catches: ['every-start', 'give-up-early', 'Counts in 32 bits'] },
    { name: 'Largest size, one large prime', size: 100000, make: (r, n) => ({ factors: Array(n).fill(999983) }), want: ({ factors }) => pairsAmong((factors.length >> 1) + 1) + pairsAmong((factors.length + 1) >> 1), breaks: 'Dividing by all numbers up to the root for each machine anew, and then looking at every stretch.', catches: ['every-start', 'give-up-early', 'Counts in 32 bits'] },
    { name: 'Largest size, all squares', size: 100000, make: (r, n) => ({ factors: r.list(n, (i) => (i ? r.int(1, 1000) ** 2 : 1000000)) }), want: ({ factors }) => pairsAmong(factors.length + 1), breaks: 'Walking on from every machine. No prime is ever left over, so every single stretch counts.', catches: ['every-start', 'give-up-early', 'Counts in 32 bits'] },
  ],
  random: (r, n = 0) => {
    if (n) return { factors: r.list(n, () => (r.chance(0.5) ? r.int(1, 1000000) : r.int(1, 12))) }
    const some = r.pick([[1, 2, 3, 4, 6], [2, 3, 5, 6, 10, 15], [1, 2, 4, 8, 9, 12, 18], [2, 5, 7, 10, 14, 35, 1]])
    return { factors: r.list(r.int(1, 7), () => r.pick(some)) }
  },
  worst: (n) => ({ factors: range(0, n).map((i) => 1 + ((i * i + 3 * i) % 29)) }),
  approaches: [{ code: { js: `
function squareStretches(factors) {
  let top = 1;                                     //@ sieve
  for (const x of factors) top = Math.max(top, x); //@ sieve
  const least = new Int32Array(top + 1).map((_, i) => i);  //@ sieve
  for (let p = 2; p * p <= top; p++) {             //@ sieve
    if (least[p] !== p) continue;
    for (let multiple = p * p; multiple <= top; multiple += p) {
      if (least[multiple] === multiple) least[multiple] = p;
    }
  }
  // XOR works on 32 bits here, so each prime gets two numbers, of 32 and 21 bits
  const roll = (bits) => Math.floor(Math.random() * 2 ** bits);
  const number = new Map(), seen = new Map([[0, 1]]);      //@ begin
  let high = 0, low = 0, count = 0;                //@ begin
  for (let x of factors) {
    while (x > 1) {
      const p = least[x];                          //@ flip
      if (!number.has(p)) number.set(p, [roll(32), roll(21)]);     //@ roll
      const [a, b] = number.get(p);                //@ flip
      high ^= a;                                   //@ flip
      low ^= b;                                    //@ flip
      x /= p;                                      //@ flip
    }
    const total = (high >>> 0) * 2 ** 21 + low;    //@ count
    const before = seen.get(total) ?? 0;           //@ count
    count += before;                               //@ count
    seen.set(total, before + 1);                   //@ count
  }
  return count;                                    //@ end
}
` } }],
}
