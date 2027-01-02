// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const SPLIT = {
  python: `
from math import isqrt


def divisors_and_primes(m):
    root = isqrt(m + 1)
    sieve = bytearray([1]) * (root + 1)
    small = []                          # all primes up to the root
    for q in range(2, root + 1):
        if sieve[q]:
            small.append(q)
            sieve[q * q::q] = bytes(len(range(q * q, root + 1, q)))

    def is_prime(p):
        for q in small:
            if q * q > p:
                break
            if p % q == 0:
                return False
        return p > 1

    low = [d for d in range(1, isqrt(m) + 1) if m % d == 0]
    divisors = sorted(set(low + [m // d for d in low]))
    return divisors, [d + 1 for d in divisors if is_prime(d + 1)]
`,
  js: `
function divisorsAndPrimes(m) {
  const small = [];                     // all primes up to the root
  const crossed = new Uint8Array(Math.floor(Math.sqrt(m + 1)) + 1);
  for (let q = 2; q < crossed.length; q++) {
    if (crossed[q]) continue;
    small.push(q);
    for (let x = q * q; x < crossed.length; x += q) crossed[x] = 1;
  }

  function isPrime(p) {
    for (const q of small) {
      if (q * q > p) break;
      if (p % q === 0) return false;
    }
    return p > 1;
  }

  const divisors = [];
  for (let d = 1; d * d <= m; d++) {
    if (m % d !== 0) continue;
    divisors.push(d);
    if (d * d < m) divisors.push(m / d);
  }
  divisors.sort((a, b) => a - b);
  return [divisors, divisors.map((d) => d + 1).filter(isPrime)];
}
`,
  java: `
  static int[] small = new int[80000];   // all primes up to the root
  static int many;

  static boolean isPrime(long p) {
    for (int i = 0; i < many && (long) small[i] * small[i] <= p; i++) {
      if (p % small[i] == 0) return false;
    }
    return p > 1;
  }

  static long[] divisorsOf(long m) {
    List<Long> divisors = new ArrayList<>();
    for (long d = 1; d * d <= m; d++) {
      if (m % d != 0) continue;
      divisors.add(d);
      if (d * d < m) divisors.add(m / d);
    }
    Collections.sort(divisors);
    return divisors.stream().mapToLong(d -> d).toArray();
  }

  static long[] primesBeside(long m, long[] divisors) {
    boolean[] crossed = new boolean[(int) Math.sqrt(m + 1) + 1];
    many = 0;
    for (int q = 2; q < crossed.length; q++) {
      if (crossed[q]) continue;
      small[many++] = q;
      for (long x = (long) q * q; x < crossed.length; x += q) crossed[(int) x] = true;
    }
    return Arrays.stream(divisors).map(d -> d + 1).filter(p -> isPrime(p)).toArray();
  }
`,
  cpp: `
vector<long long> divisors, primes;

void findDivisorsAndPrimes(long long m) {
  vector<int> small;                    // all primes up to the root
  vector<char> crossed((int)sqrt((double)(m + 1)) + 1);
  for (long long q = 2; q < (long long)crossed.size(); q++) {
    if (crossed[q]) continue;
    small.push_back(q);
    for (long long x = q * q; x < (long long)crossed.size(); x += q) crossed[x] = 1;
  }
  divisors.clear();
  for (long long d = 1; d * d <= m; d++) {
    if (m % d != 0) continue;
    divisors.push_back(d);
    if (d * d < m) divisors.push_back(m / d);
  }
  sort(divisors.begin(), divisors.end());
  primes.clear();
  for (long long d : divisors) {
    bool prime = true;
    for (int q : small) {
      if ((long long)q * q > d + 1) break;
      if ((d + 1) % q == 0) { prime = false; break; }
    }
    if (prime) primes.push_back(d + 1);
  }
}
`,
}
export default {
  level: 'very hard',
  sections: ['numbers', 'number-theory'],
  call: {
    name: 'withStrangers',
    takes: { m: { type: 'long', label: 'Number of strangers', min: 1, max: 1000000000000, most: 200 } },
    gives: 'long[]',
  },
  examples: [
    { in: { m: 20 }, out: [5, 25, 66], why: '25, 33, 44, 50 and 66 have exactly 20 strangers each. 21 is no prime, it has only 12, so it is not among them.' },
    { in: { m: 18 }, out: [4, 19, 54], why: 'The prime 19 has 18 strangers, all numbers below it. So do 27, 38 and 54.' },
    { in: { m: 15 }, out: [0, 0, 0], why: 'If x is a stranger of n, so is n - x. They come in pairs, so from n = 3 on their number is never odd.' },
  ],
  hidden: [
    { name: 'One stranger', in: { m: 1 }, breaks: 'Beginning with 2, or calling every odd m hopeless. 1 is a stranger of itself, so 1 and 2 have one stranger each.', catches: ['Says none for every odd number'] },
    { name: 'Even, and still none', in: { m: 14 }, breaks: 'Trusting that an even m always has an answer. 15 is no prime, and 7 is not one above any divisor.', catches: ['Takes every divisor plus one'] },
    { name: 'A power of a prime', in: { m: 42 }, breaks: 'Using each prime once. 49 is 7 times 7: the first 7 brings 6, the second one 7, and 6 times 7 is 42.', catches: ['Uses each prime only once', 'Counts a second 7 like the first'] },
    { name: 'Many small primes', in: { m: 48 }, breaks: 'Stopping too early. 210 is 2 · 3 · 5 · 7 and has only 48 strangers, so the largest n is more than four times as large as m.', catches: ['Stops at twice m'] },
    { name: 'The same number twice', in: { m: 24 }, breaks: 'Choosing the primes in any order. 2 · 3 · 13 comes along in six orders, but it is one number.', catches: ['Finds the same number in every order'] },
    { name: 'The square of a prime looks like one', in: { m: 24 * 7 }, breaks: 'Ending the test for primes just before the root. 169 is 13 times 13, and 168 is m.', catches: ['Ends the prime test too early'] },
    { name: 'Eight factorial', in: { m: 40320 }, breaks: 'Small slips in a large search. There are 359 numbers, between 40,723 and 210,210.', catches: ['Uses each prime only once', 'Takes every divisor plus one', 'Stops at twice m'] },
    { name: 'One below a large prime', make: () => ({ m: 999999999988 }), want: () => [2, 999999999989, 1999999999978], breaks: 'Going through all n. Only two numbers have so many strangers, the largest prime below the limit and its double.', catches: ['every-number'] },
    { name: 'One below a large square', make: () => ({ m: 999966000288 }), want: () => [103, 999972735413, 4374851251470], breaks: 'A test for primes that ends one too early. m + 1 is 999,983 times 999,983, so it is no prime.', catches: ['every-number', 'Ends the prime test too early'] },
    { name: 'The largest m', make: () => ({ m: 1000000000000 }), want: () => [464, 1000062516001, 4510352343750], breaks: 'Numbers of 32 bits. All 464 numbers are larger than 1,000,000,000,000.', catches: ['every-number'] },
    { name: 'The most divisors', make: () => ({ m: 963761198400 }), want: () => [177994, 963763166701, 4638102368130], breaks: 'Searching prime by prime. This m has 6,720 divisors, no other up to the limit has more, and 1,601 primes to choose from.', catches: ['every-number', 'prime-by-prime'] },
    { name: 'The most answers', make: () => ({ m: 996323328000 }), want: () => [3020942, 996323328001, 6383356289310], breaks: 'Finding the numbers one by one. There are 3 million of them, at the ends of 52 million branches, in whatever order you take the primes.', catches: ['every-number', 'prime-by-prime'] },
  ],
  random: (r) => ({ m: r.chance(0.15) ? r.int(1, 120) : 2 * r.int(1, 100) }),
  worst: (n) => ({ m: 2 * n }),
  approaches: [{ code: { js: `${SPLIT.js}
function withStrangers(m) {
  const [divisors, primes] = divisorsAndPrimes(m);
  const place = new Map(divisors.map((d, i) => [d, i]));
  const count = new Array(divisors.length).fill(0);
  const smallest = new Array(divisors.length).fill(0);
  const largest = new Array(divisors.length).fill(0);
  count[0] = smallest[0] = largest[0] = 1;                //@ begin

  for (const p of primes) {
    const most = m / (p - 1);                             //@ prime
    for (let i = divisors.length - 1; i >= 0; i--) {
      if (most % divisors[i] !== 0) continue;
      const goal = place.get(divisors[i] * (p - 1));
      let left = divisors[i], number = p;
      while (true) {
        const from = place.get(left);
        if (count[from] > 0) {
          const low = smallest[from] * number;
          const high = largest[from] * number;
          if (count[goal] === 0 || low < smallest[goal]) smallest[goal] = low;
          if (high > largest[goal]) largest[goal] = high;
          count[goal] += count[from];                     //@ join
        }
        if (left % p !== 0) break;
        left /= p;
        number *= p;
      }
    }
  }
  const last = divisors.length - 1;
  return [count[last], smallest[last], largest[last]];    //@ answer
}
` } }],
}
