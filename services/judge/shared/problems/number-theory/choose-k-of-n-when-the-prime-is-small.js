// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const isPrime = (n) => { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true }
const under = (r, n, p) => { let k = 0, worth = 1; for (let m = n; m > 0; m = Math.floor(m / p)) { k += worth * r.int(0, m % p); worth *= p } return k }
const oneTooLarge = (r, size) => {
  const p = 13, count = Math.max(1, Math.floor(Math.log(size) / Math.log(p))), middle = count >> 1
  let n = 0, k = 0
  for (let i = 0; i < count; i++) { n = n * p + (i === middle ? 3 : 12); k = k * p + (i === middle ? 4 : r.int(1, 11)) }
  return { n, k, p }
}
export default {
  level: 'hard',
  sections: ['numbers'],
  call: {
    name: 'waysToPick',
    takes: {
      n: { type: 'long', label: 'Parcels in the depot', min: 0, max: 1000000000000000, most: 60 },
      k: { type: 'long', label: 'Parcels on the train', min: 0, max: 1000000000000000, most: 60 },
      p: { type: 'int', label: 'Prime number p', min: 2, max: 999983, most: 11 },
    },
    gives: 'int',
    valid: ({ p }) => (isPrime(p) ? undefined : `${p} is not a prime number.`),
  },
  examples: [
    { in: { n: 13, k: 7, p: 5 }, out: 1, why: 'There are 1,716 ways to pick 7 of 13 parcels, and 1,716 is 343 times 5 and 1 more.' },
    { in: { n: 11, k: 4, p: 5 }, out: 0, why: 'There are 330 ways. That is a multiple of 5, so nothing is left.' },
    { in: { n: 60, k: 10, p: 7 }, out: 4, why: 'There are 75,394,027,566 ways, and this number leaves 4 when it is divided by 7.' },
    { in: { n: 6, k: 9, p: 3 }, out: 0, why: 'Nine parcels cannot be picked where only six lie.' },
  ],
  hidden: [
    { name: 'An empty depot', in: { n: 0, k: 0, p: 2 }, breaks: 'Returning 0 because there are no parcels. To pick nothing is one way, also here.' },
    { name: 'One parcel too many', in: { n: 6, k: 7, p: 7 }, breaks: 'Leaving out a digit of k that is larger than the one of n. In base 7 the two are 06 and 10, and 1 of 0 cannot be picked.', catches: ['Skips a digit that is too large'] },
    { name: 'All of them', in: { n: 17, k: 17, p: 3 }, breaks: 'Dividing by 17!, which leaves 0 by 3. There is one way, and the formula with factorials says 0.', catches: ['Divides by factorials that are 0', 'Splits off one digit only'] },
    { name: 'As many parcels as the prime', in: { n: 7, k: 3, p: 7 }, breaks: 'Forgetting that a factor 7 is left over above the line. 35 ways leave 0.', catches: ['Cancels the prime and forgets the rest', 'Skips a digit that is too large'] },
    { name: 'Two full rings', in: { n: 14, k: 7, p: 7 }, breaks: 'Taking 0 as soon as n is not smaller than p. The 3,432 ways leave 2.', catches: ['Divides by factorials that are 0'] },
    { name: 'Three digits', in: { n: 59, k: 31, p: 5 }, breaks: 'Splitting into rings once and using factorials for the rings. There are 11 of them, and 11! leaves 0 by 5 again.', catches: ['Splits off one digit only', 'Divides by factorials that are 0'] },
    { name: 'Seventeen digits of ways', in: { n: 58, k: 29, p: 13 }, breaks: 'Working out the number itself with decimals. It has 17 digits, and a double keeps only 15 or 16 of them.', catches: ['Works out the number with decimals'] },
    { name: 'The only even prime', in: { n: 21, k: 5, p: 2 }, breaks: 'An inverse that goes wrong for p = 2, where the power is p - 2 = 0. The 20,349 ways are odd.', catches: ['Divides by factorials that are 0', 'Splits off one digit only'] },
    { name: 'Everything goes on the train', in: { n: 1000000000000000, k: 1000000000000000, p: 3 }, breaks: 'A loop over all parcels that are taken, without seeing that nothing stays behind.', catches: ['Divides by factorials that are 0'] },
    { name: 'A million out of a quadrillion', size: 1000000000000000, make: (r, n) => ({ n, k: Math.min(1000000, Math.floor(n / 2)), p: 999983 }), breaks: 'Factorials of a number beyond the prime. Here also the decimals overflow long before the end.', catches: ['Divides by factorials that are 0', 'Works out the number with decimals'] },
    { name: 'A large prime, and many parcels', size: 1000000000000000, make: (r, n) => ({ n, k: under(r, n, 999983), p: 999983 }), breaks: 'Multiplying out the fraction, factor by factor. These are more than a hundred trillion factors.', catches: ['cancel-the-prime', 'Divides by factorials that are 0'] },
    { name: 'Fifty digits in base 2', size: 1000000000000000, make: (r, n) => ({ n, k: under(r, n, 2), p: 2 }), want: () => 1, breaks: 'The fraction again, now with the smallest prime. Every second factor has to be cleared of its twos first.', catches: ['cancel-the-prime', 'Divides by factorials that are 0', 'Splits off one digit only'] },
    { name: 'One digit in the middle', size: 1000000000000000, make: oneTooLarge, want: () => 0, breaks: 'Leaving a digit out because it does not fit. Of the thirteen digits of k only the one in the middle is too large, and the answer is 0.', catches: ['cancel-the-prime', 'Skips a digit that is too large'] },
    { name: 'Largest numbers, by chance', size: 1000000000000000, make: 'random', breaks: 'A loop over the parcels, and every shortcut that is only right for numbers below the square of the prime.', catches: ['cancel-the-prime', 'Divides by factorials that are 0', 'Splits off one digit only'] },
  ],
  random: (r, size) => {
    const p = r.pick(size ? [7, 11, 101, 997] : [2, 3, 5, 7, 11]), n = size ? r.int(Math.ceil(size / 2), size) : r.int(0, 60)
    return { n, k: size || r.chance(0.7) ? under(r, n, p) : r.int(0, n + 2), p }
  },
  worst: (n) => ({ n, k: Math.floor(n / 2), p: 7 }),
  approaches: [{ code: { js: `
function power(base, exponent, p) {
  let result = 1;
  for (let e = exponent; e > 0; e = Math.floor(e / 2)) {
    if (e % 2 === 1) result = result * base % p;
    base = base * base % p;
  }
  return result;
}

function waysToPick(n, k, p) {
  const products = new Array(p).fill(1);           //@ table
  for (let i = 1; i < p; i++) {
    products[i] = products[i - 1] * i % p;         //@ table
  }
  let ways = 1;                                    //@ begin
  while (k > 0) {
    const loose = n % p, take = k % p;             //@ digit
    if (take > loose) return 0;                    //@ zero
    const below = products[take] * products[loose - take] % p;       //@ times
    ways = ways * products[loose] % p * power(below, p - 2, p) % p;  //@ times
    n = Math.floor(n / p);                         //@ rings
    k = Math.floor(k / p);                         //@ rings
  }
  return ways;                                     //@ end
}
` } }],
}
