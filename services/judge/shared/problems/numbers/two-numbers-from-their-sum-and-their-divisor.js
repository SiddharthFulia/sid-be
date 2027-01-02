// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const isPrime = (n) => { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true }
const primeUpTo = (n) => { let p = Math.max(2, n); while (!isPrime(p)) p--; return p }
export default {
  level: 'medium',
  call: {
    name: 'wallLengths',
    takes: {
      total: { type: 'long', label: 'Both walls together', min: 2, max: 1000000000000, most: 32 },
      tile: { type: 'long', label: 'Widest tile', min: 1, max: 1000000000000, most: 32 },
    },
    gives: 'long[]',
  },
  examples: [
    { in: { total: 30, tile: 3 }, out: [2, 9, 21], why: '3 and 27 are possible, and 9 and 21. For 6 and 24 a tile of 6 cm would fit, for 12 and 18 as well, and for 15 and 15 even one of 15 cm.' },
    { in: { total: 18, tile: 9 }, out: [1, 9, 9], why: 'Two walls of the same length. A tile as wide as the wall itself is allowed.' },
    { in: { total: 20, tile: 6 }, out: [0, 0, 0], why: 'Two lengths that are multiples of 6 have a sum that is one too, and 20 is none.' },
    { in: { total: 32, tile: 2 }, out: [4, 14, 18], why: 'In tiles the walls are 1 and 15, 3 and 13, 5 and 11, or 7 and 9 long. The last two are closest.' },
  ],
  hidden: [
    { name: 'The shortest walls', in: { total: 2, tile: 1 }, breaks: 'Halving 1 and rounding down. The two walls of 1 cm are the only pair that is its own mirror image.', catches: ['Halves one way to none'] },
    { name: 'One tile for everything', in: { total: 7, tile: 7 }, breaks: 'Dividing a single tile between two walls. One of them would be 0 cm long.' },
    { name: 'The tile does not go into the total', in: { total: 23, tile: 5 }, breaks: 'Rounding 23 / 5 down to 4 tiles and going on. No two multiples of 5 add up to 23.', catches: ['Never checks that the tile fits'] },
    { name: 'A tile wider than both walls', in: { total: 10, tile: 14 }, breaks: 'A tile that is larger than the total. There are 0 tiles then, and nothing to choose from.' },
    { name: 'Twice an odd number of tiles', in: { total: 28, tile: 2 }, breaks: 'Taking the two next to the middle. With 14 tiles these are 6 and 8, and a tile twice as wide fits along both.', catches: ['Takes the two next to the middle', 'Counts every multiple of the tile'] },
    { name: 'Four times an odd number', in: { total: 60, tile: 5 }, breaks: 'Going two steps away from the middle whenever the number of tiles is even. With 12 tiles 5 and 7 are fine.', catches: ['Counts both orders as two ways'] },
    { name: 'The square of a prime', in: { total: 147, tile: 3 }, breaks: 'Treating the second 7 of 49 like a new prime. Only every seventh number shares a factor with 49, so 42 stay and not 36.', catches: ['Takes a repeated prime twice'] },
    { name: 'A large prime at the end', in: { total: 5982, tile: 3 }, breaks: 'Stopping at the root. 1,994 tiles are 2 · 997, and 997 is never met on the way.', catches: ['Forgets the prime that remains'] },
    { name: 'One centimetre too much', in: { total: 301, tile: 100 }, breaks: 'Checking only that the total is long enough for two tiles. Walls of 100 and 200 cm leave one centimetre over.', catches: ['Never checks that the tile fits'] },
    { name: 'A wide tile and a long wall', size: 1000000000000, make: (r, n) => ({ total: n, tile: Math.max(1, Math.floor(n / 2000000)) }), breaks: 'Going along the wall centimetre by centimetre. There are 500 billion of them, but only 2 million tiles.', catches: ['every-length'] },
    { name: 'The longest walls', size: 1000000000000, make: (r, n) => ({ total: n, tile: 1 }), breaks: 'Keeping the number of ways in 32 bits. There are 200 billion, and counting them one by one takes too long.', catches: ['every-length', 'in-tiles', 'Takes a repeated prime twice'] },
    { name: 'One tile as long as the longest walls', size: 1000000000000, make: (r, n) => ({ total: n, tile: n }), want: () => [0, 0, 0], breaks: 'Looking for primes of 1, or for a wall of no length at all.', catches: ['every-length'] },
    { name: 'The largest prime', size: 1000000000000, make: (r, n) => ({ total: primeUpTo(n), tile: 1 }), want: ({ total }) => [(total - 1) / 2, (total - 1) / 2, (total + 1) / 2], breaks: 'A search for factors that goes beyond the root. A prime has none there, and a trillion steps would be wasted.', catches: ['every-length', 'in-tiles', 'Forgets the prime that remains'] },
    { name: 'The square of a large prime', size: 1000000000000, make: (r, n) => ({ total: primeUpTo(Math.floor(Math.sqrt(n))) ** 2, tile: 1 }), want: ({ total }) => { const p = Math.round(Math.sqrt(total)); return [(p * (p - 1)) / 2, (total - 1) / 2, (total + 1) / 2] }, breaks: 'Looking for primes only below the root. This number of tiles is 999,983 times itself and has no other prime.', catches: ['every-length', 'in-tiles', 'Takes a repeated prime twice'] },
    { name: 'Long walls, by chance', size: 1000000000000, make: 'random', breaks: 'Trying every wall for its tile. Here the number of tiles has several primes of different sizes.', catches: ['every-length', 'in-tiles'] },
  ],
  random: (r, size) => {
    if (size) { const tile = r.int(1, Math.max(1, Math.min(1000, Math.floor(size / 2)))); return { total: Math.max(2, tile * Math.floor(size / tile)), tile } }
    if (r.chance(0.12)) return { total: r.int(2, 32), tile: r.int(1, 32) }
    const tiles = r.int(2, 16), tile = r.int(1, Math.floor(32 / tiles))
    return { total: tiles * tile, tile }
  },
  worst: (n) => ({ total: primeUpTo(n), tile: 1 }),
  approaches: [{ code: { js: `
function gcd(a, b) {
  while (b > 0) [a, b] = [b, a % b];
  return a;
}

function wallLengths(total, tile) {
  if (total % tile !== 0 || total === tile) {   //@ check
    return [0, 0, 0];                    //@ none
  }
  const m = total / tile;                //@ tiles
  let free = m, rest = m;                //@ tiles
  for (let p = 2; p * p <= rest; p++) {
    if (rest % p === 0) {
      free -= free / p;                  //@ prime
      while (rest % p === 0) rest /= p;  //@ prime
    }
  }
  if (rest > 1) {
    free -= free / rest;                 //@ rest
  }
  const count = Math.floor((free + 1) / 2);   //@ ways
  let x = Math.floor(m / 2);             //@ middle
  while (gcd(x, m) !== 1) {
    x--;                                 //@ down
  }
  return [count, x * tile, (m - x) * tile];   //@ end
}
` } }],
}
