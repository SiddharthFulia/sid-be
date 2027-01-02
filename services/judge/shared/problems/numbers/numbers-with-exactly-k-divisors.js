// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43], LIMIT = 9000000000000000
const smallest = (k) => {
  let best = LIMIT + 1
  const go = (i, left, most, value) => {
    if (left === 1) { best = Math.min(best, value); return }
    for (let e = 1; e <= most && value <= Math.floor((best - 1) / PRIMES[i]); e++) { value *= PRIMES[i]; if (left % (e + 1) === 0) go(i + 1, left / (e + 1), e, value) }
  }
  go(0, k, k, 1)
  return best > LIMIT ? -1 : best
}
const NEAR = [1, 2, 3, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 21, 24, 25, 27, 28, 30, 32, 35, 36, 40, 42, 45, 48, 50, 54, 60]
export default {
  level: 'hard',
  sections: ['number-theory', 'backtracking'],
  call: {
    name: 'fewestChildren',
    takes: { k: { type: 'int', label: 'Ways to form teams', min: 1, max: 50000, most: 60 } },
    gives: 'long',
  },
  examples: [
    { in: { k: 24 }, out: 360, why: '360 = 2 · 2 · 2 · 3 · 3 · 5 has 24 divisors, from 1, 2, 3, 4, 5 and 6 up to 120, 180 and 360. 420 = 2 · 2 · 3 · 5 · 7 has 24 as well, but it is larger.' },
    { in: { k: 7 }, out: 64, why: '64 has the divisors 1, 2, 4, 8, 16, 32 and 64. 24 is much smaller, but it has 8 of them, and that is one too many.' },
    { in: { k: 1 }, out: 1, why: 'One child alone can only form one team.' },
    { in: { k: 15 }, out: 144, why: '144 is 2 · 2 · 2 · 2 · 3 · 3. With 2 · 2 · 3 · 3 · 3 · 3 = 324 there are 15 ways too.' },
  ],
  hidden: [
    { name: 'Two ways', in: { k: 2 }, breaks: 'Beginning with something other than the 2. The smallest number with two divisors is the smallest prime.' },
    { name: 'Eight ways', in: { k: 8 }, breaks: 'Splitting 8 into 2 · 2 · 2, which gives 2 · 3 · 5 = 30. With 4 · 2 it is 8 · 3 = 24.', catches: ['Splits k into primes'] },
    { name: 'Eleven ways', in: { k: 11 }, breaks: 'Taking a number with at least 11 divisors. 60 has 12 of them, and the first one with exactly 11 is 1,024.', catches: ['Is content with more than k'] },
    { name: 'Ten ways', in: { k: 10 }, breaks: 'Giving the larger exponent to the larger prime. 2 · 3 · 3 · 3 · 3 is 162, and 2 · 2 · 2 · 2 · 3 is 48.', catches: ['Gives the small factors to the small primes'] },
    { name: 'Three primes are better than two', in: { k: 12 }, breaks: 'Stopping after the 2 and the 3. 72 has 12 divisors, and with a 5 it goes down to 60.', catches: ['Stops after two primes'] },
    { name: 'Twenty-seven ways', in: { k: 27 }, breaks: 'Joining factors as soon as they are equal. Here the split into primes is right: 4 · 9 · 25 = 900.', catches: ['Stops after two primes', 'Is content with more than k'] },
    { name: 'Thirty-two ways', in: { k: 32 }, breaks: 'Five primes, 2 · 3 · 5 · 7 · 11 = 2,310. To take the 2 three times and leave out the 11 gives 840.', catches: ['Splits k into primes', 'Stops after two primes'] },
    { name: 'Sixty ways', in: { k: 60 }, breaks: 'Taking the first way to write 60 that comes along. There are 11, and only 5 · 3 · 2 · 2 leads to 5,040.', catches: ['Stops after two primes', 'Gives the small factors to the small primes'] },
    { name: 'The last prime that works', size: 53, make: (r, n) => ({ k: n }), breaks: 'Counting up from 1. For a prime k only a power of 2 will do, and here it has 16 digits.', catches: ['number-by-number', 'Is content with more than k'] },
    { name: 'One prime further', size: 59, make: (r, n) => ({ k: n }), breaks: 'Returning a number above the limit. 2 to the power of 58 has 18 digits, so the answer is -1.', catches: ['number-by-number', 'Forgets the limit'] },
    { name: 'The most ways below the limit', size: 41472, make: (r, n) => ({ k: n }), breaks: 'Too few primes, or a product that is checked after it ran over. The answer needs all primes up to 31, and it is close to the limit.', catches: ['number-by-number', 'Splits k into primes', 'Stops after two primes'] },
    { name: 'A k with very many products', size: 40320, make: (r, n) => ({ k: n }), breaks: 'Looking for a single best rule. There are 2,116 ways to write 40,320 as a product, and the best one is hidden among them.', catches: ['number-by-number', 'Stops after two primes'] },
    { name: 'Many ways, and still too large', size: 46080, make: (r, n) => ({ k: n }), breaks: 'Returning the smallest number without a look at the limit. Here it would have 17 digits.', catches: ['number-by-number', 'Forgets the limit'] },
    { name: 'The largest k', size: 50000, make: (r, n) => ({ k: n }), breaks: 'Multiplying first and comparing then. The prime factor 5 of k occurs five times and makes every product huge.', catches: ['number-by-number', 'Forgets the limit'] },
    { name: 'A large k, by chance', size: 30000, make: 'random', breaks: 'Every rule of thumb for the exponents, and every search that looks at the numbers one by one.', catches: ['number-by-number', 'Splits k into primes'] },
  ],
  random: (r, size) => {
    if (!size) return { k: r.pick(NEAR) }
    // A product of small factors, as long as its number stays below the limit
    let k = 1
    for (let tries = 0; tries < 60; tries++) { const next = k * r.pick([2, 2, 2, 3, 3, 4, 5, 7]); if (next <= size && smallest(next) > 0) k = next }
    return { k }
  },
  worst: (n) => ({ k: n }),
  approaches: [{ code: { js: `
const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43];
const LIMIT = 9000000000000000;

function fewestChildren(k) {
  let best = LIMIT + 1;                  //@ begin

  function choose(i, left, most, value) {
    if (left === 1) {
      best = Math.min(best, value);      //@ done
      return;
    }
    for (let e = 1; e <= most; e++) {
      if (value > Math.floor((best - 1) / PRIMES[i])) {   //@ stop
        break;                           //@ stop
      }
      value *= PRIMES[i];
      if (left % (e + 1) === 0) {
        choose(i + 1, left / (e + 1), e, value);   //@ take
      }
    }
  }

  choose(0, k, k, 1);
  return best <= LIMIT ? best : -1;      //@ end
}
` } }],
}
