// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const isPrime = (n) => { for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return n > 1 }
const primeUpTo = (n) => { while (!isPrime(n)) n--; return n }
function power(a, e, m) {
  let r = 1n, x = BigInt(a)
  for (let k = BigInt(e), M = BigInt(m); k > 0n; k >>= 1n) { if (k & 1n) r = (r * x) % M; x = (x * x) % M }
  return Number(r)
}
function root(m) {
  const parts = []
  let rest = m - 1
  for (let d = 2; d * d <= rest; d++) if (rest % d === 0) { parts.push(d); while (rest % d === 0) rest /= d }
  if (rest > 1) parts.push(rest)
  let a = m > 3 ? 2 : m - 1
  while (parts.some((q) => power(a, (m - 1) / q, m) === 1)) a++
  return a
}
export default {
  level: 'hard',
  sections: ['numbers'],
  call: {
    name: 'hopsToSlab',
    takes: {
      a: { type: 'long', label: 'Times this at each hop, a', min: 1, max: 2999999998 },
      b: { type: 'long', label: 'Wanted slab, b', min: 1, max: 2999999998 },
      m: { type: 'long', label: 'Prime number m', min: 2, max: 3000000000, most: 37 },
    },
    gives: 'long',
    valid({ a, b, m }) {
      if (!isPrime(m)) return 'm has to be a prime, such as 7, 13, 19, 23, 29, 31 or 37.'
      if (a >= m || b >= m) return `a and b have to be below m, so at most ${m - 1}.`
    },
  },
  examples: [
    { in: { a: 2, b: 20, m: 37 }, out: 25, why: 'The way begins 1, 2, 4, 8, 16, 32, and then comes 64, less 37, so 27. After 24 hops the crow is on slab 10, and one more hop leads to 20.' },
    { in: { a: 2, b: 15, m: 29 }, out: 27, why: 'The crow comes past all 28 slabs, and 15 is the last of them. The hop after that leads from 15 to 30, less 29, so back to slab 1.' },
    { in: { a: 4, b: 3, m: 7 }, out: -1, why: 'The crow goes 1, 4, 2 and then 1 again. It never gets to the slabs 3, 5 and 6.' },
    { in: { a: 5, b: 1, m: 11 }, out: 0, why: 'It sits on slab 1 without a single hop.' },
  ],
  cases: [
    { name: 'The smallest prime', in: { a: 1, b: 1, m: 2 } },
    { name: 'The crow never leaves slab 1', in: { a: 1, b: 4, m: 5 } },
    { name: 'Only back and forth', in: { a: 12, b: 12, m: 13 } },
    { name: 'A round shorter than a line', in: { a: 7, b: 11, m: 19 } },
    { name: 'A short round without the slab', in: { a: 2, b: 3, m: 31 } },
    { name: 'One hop', in: { a: 10, b: 10, m: 17 } },
    { name: 'The last slab of a long round', in: { a: 2, b: 500002, m: 1000003 } },
    { name: 'A short round among many slabs', in: { a: 1000002, b: 1000002, m: 1000003 } },
    { name: 'Large numbers, short way', in: { a: 2999999900, b: 2068405702, m: 2999999929 } },
    { name: 'A slab before the first milestone', in: { a: 5, b: 625, m: 999983 } },
  ],
  large: [1000, 1000000, 3000000000],
  random(r, n) {
    const m = n ? primeUpTo(r.int(Math.ceil(n / 2), n)) : r.pick([5, 7, 11, 13, 17, 19, 23, 29, 31, 37]), a = r.int(n ? 2 : 1, m - 1)
    return { a, b: r.int(0, 3) ? power(a, r.int(0, m - 2), m) : r.int(1, m - 1), m }
  },
  worst(n) {
    const m = primeUpTo(n), a = root(m)
    return { a, b: power(a, m - 2, m), m }
  },
  approaches: [{ code: { js: `
function hopsToSlab(a, b, m) {
  if (b === 1) return 0;               //@ zero
  const times = BigInt(a), size = BigInt(m);
  const k = Math.ceil(Math.sqrt(m));   //@ width
  const prints = new Map();
  let slab = BigInt(b), stride = 1n;
  for (let j = 0; j < k; j++) {
    prints.set(slab, j);               //@ print
    slab = slab * times % size;        //@ print
    stride = stride * times % size;
  }
  let here = 1n;
  for (let hops = k; hops < m + k; hops += k) {
    here = here * stride % size;       //@ stride
    const j = prints.get(here);
    if (j !== undefined) return hops - j;   //@ meet
  }
  return -1;                           //@ never
}
` } }],
}
