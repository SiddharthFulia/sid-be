// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const root = (n) => Math.floor(Math.sqrt(n))
export default {
  level: 'very hard',
  sections: ['number-theory', 'dp-sequences'],
  call: {
    name: 'primeLoad',
    takes: { n: { type: 'long', label: 'Number of stones', min: 1, max: 10000000000, most: 40 } },
    gives: 'string',
  },
  time: 2000,
  examples: [
    { in: { n: 34 }, out: '160', why: 'She takes 2, 3, 5, 7, 11, 13, 17, 19, 23, 29 and 31. Together they weigh 160 grams.' },
    { in: { n: 25 }, out: '100', why: 'The nine primes up to 23 make 100. 25 is 5 · 5 and stays where it is.' },
    { in: { n: 1 }, out: '0', why: 'The only stone has the number 1, and 1 is no prime. She takes nothing.' },
  ],
  hidden: [
    { name: 'Two stones', in: { n: 2 }, breaks: 'Leaving out the last stone. The row ends with a prime here, and it belongs to the load.', catches: ['Stops before n'] },
    { name: 'The smallest square', in: { n: 4 }, breaks: 'Beginning to cross out behind p · p. Then the 4 stays in the sum, and it becomes 9 instead of 5.', catches: ['Leaves the squares of primes in'] },
    { name: 'An end below a square', in: { n: 30 }, breaks: 'Letting the 3 work on the sum up to 4. 3 · 3 is above 4, so nothing may go there, and the sum even grows.', catches: ['Also changes sums below p · p'] },
    { name: 'The square of seven', in: { n: 49 }, breaks: 'Ending the work with a strict comparison. Only the 7 removes the 49, and only if 7 · 7 up to n counts.', catches: ['Leaves the squares of primes in'] },
    { name: 'Five thousand stones', in: { n: 5000 }, breaks: 'Changing the small sums before the large ones. A large sum then takes away what was taken from the small one a moment ago.', catches: ['Changes the small sums first', 'Forgets the smaller primes'] },
    { name: 'More than 32 bits', in: { n: 300000 }, breaks: 'Adding up with 32 bits. The load weighs 3,709,507,114 grams, which is more than 2,147,483,647.', catches: ['Adds up with 32 bits'] },
    { name: 'A hundred million stones', size: 100000000, make: 'worst', want: ({ n }) => (n === 100000000 ? '279209790387276' : undefined), breaks: 'Looking for a divisor of each number. For the primes alone that is many billions of divisions.', catches: ['number-by-number', 'Adds up with 32 bits'], near: ['crossed-out-in-blocks'] },
    { name: 'Ten billion stones', size: 10000000000, make: 'worst', want: () => '2220822432581729238', breaks: 'Crossing out every number, even block by block. And adding up in a decimal number: the last digits are lost.', catches: ['number-by-number', 'crossed-out-in-blocks', 'Adds up in a decimal number', 'Adds up with 32 bits'] },
    { name: 'The last stone is a prime', size: 9999999967, make: (r, n) => ({ n }), want: () => '2220822432581729238', breaks: 'Ending one stone too early. 9,999,999,967 is the last prime below ten billion, and all of its weight would be missing.', catches: ['number-by-number', 'crossed-out-in-blocks', 'Stops before n'] },
    { name: 'The square of a large prime', size: 9998200081, make: (r, n) => ({ n: Math.max(2, root(n)) ** 2 }), breaks: 'Stopping just before the root. 9,998,200,081 is 99,991 · 99,991 and has no smaller divisor.', catches: ['number-by-number', 'crossed-out-in-blocks', 'Leaves the squares of primes in'] },
    { name: 'Billions of stones, by chance', size: 10000000000, make: 'random', breaks: 'Every way that touches each stone once.', catches: ['number-by-number', 'crossed-out-in-blocks: python, js, java'], near: ['crossed-out-in-blocks: cpp'] },
  ],
  random: (r, size) => ({ n: size ? r.int(Math.ceil(size / 2), size) : r.int(1, 40) }),
  worst: (n) => ({ n }),
  approaches: [{ code: { js: `
function primeLoad(n) {
  const BASE = 1e9, r = Math.floor(Math.sqrt(n));
  // A sum is high · BASE + low, both parts exact
  const sums = () => ({ high: new Float64Array(r + 1), low: new Float64Array(r + 1) });
  const small = sums(), large = sums();
  const begin = (s, i, v) => {
    const all = BigInt(v) * BigInt(v + 1) / 2n - 1n;
    s.high[i] = Number(all / 1000000000n);
    s.low[i] = Number(all % 1000000000n);
  };
  for (let i = 1; i <= r; i++) {
    begin(small, i, i);                  //@ begin
    begin(large, i, Math.floor(n / i));  //@ begin
  }
  const cross = (s, i, from, j, p) => {
    const low = s.low[i] - p * (from.low[j] - small.low[p - 1]);
    const carry = Math.floor(low / BASE);
    s.low[i] = low - carry * BASE;
    s.high[i] += carry - p * (from.high[j] - small.high[p - 1]);
  };
  for (let p = 2; p <= r; p++) {
    if (small.low[p] === small.low[p - 1] && small.high[p] === small.high[p - 1]) continue;
    const m = Math.floor(n / p), end = Math.min(r, Math.floor(n / (p * p)));
    for (let i = 1; i <= end; i++) {
      if (i * p <= r) cross(large, i, large, i * p, p);   //@ large
      else cross(large, i, small, Math.floor(m / i), p);   //@ large
    }
    for (let v = r; v >= p * p; v--) {
      cross(small, v, small, Math.floor(v / p), p);   //@ small
    }
  }
  return String(BigInt(large.high[1]) * 1000000000n + BigInt(large.low[1]));   //@ end
}
` } }],
}
