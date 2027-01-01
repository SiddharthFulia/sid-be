// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const gcd = (a, b) => (b ? gcd(b, a % b) : a)
export default {
  level: 'medium',
  call: {
    name: 'weightsFor',
    takes: {
      a: { type: 'long', label: 'First kind, grams', min: 1, max: 1000000000000000, most: 99 },
      b: { type: 'long', label: 'Second kind, grams', min: 1, max: 1000000000000000, most: 99 },
    },
    gives: 'long[]',
  },
  examples: [
    { in: { a: 30, b: 21 }, out: [-2, 3], why: '3 divides both, and 3 · 21 - 2 · 30 is 63 - 60 = 3. Another right answer is [5, -7], because 150 - 147 is 3 too.' },
    { in: { a: 15, b: 40 }, out: [3, -1], why: 'Three weights of 15 on the right make 45. One of 40 next to the flour leaves 5 for the flour.' },
    { in: { a: 7, b: 28 }, out: [1, 0], why: '7 divides 28, so one weight of 7 grams is enough.' },
    { in: { a: 13, b: 8 }, out: [-3, 5], why: '5 · 8 is 40 and 3 · 13 is 39. The two have no common divisor above 1.' },
  ],
  same: (got, want, { a, b }) => got.length === 2 && got.every((n) => Number.isSafeInteger(n) && Math.abs(n) < 1e15 + 1) && BigInt(a) * BigInt(got[0]) + BigInt(b) * BigInt(got[1]) === BigInt(gcd(a, b)),
  cases: [
    { name: 'Only weights of 1 gram', in: { a: 1, b: 1 } },
    { name: 'Two equal weights', in: { a: 36, b: 36 } },
    { name: 'One gram and a heavy weight', in: { a: 90, b: 1 } },
    { name: 'The second divides the first', in: { a: 96, b: 24 } },
    { name: 'Neighbouring numbers, smaller first', in: { a: 55, b: 56 } },
    { name: 'A large common divisor', in: { a: 84, b: 60 } },
    { name: 'Neighbours in the Fibonacci row', in: { a: 17711, b: 28657 } },
    { name: 'The heaviest weights', in: { a: 1000000000000000, b: 1000000000000000 } },
    { name: 'Heavy, and close together', in: { a: 1000000000000000, b: 999999999999999 } },
  ],
  large: [1000, 1000000000000, 1000000000000000],
  random(r, n) {
    const shared = n ? r.int(1, 30) : r.pick([1, 1, 2, 3, 5, 7]), most = Math.floor((n || 99) / shared)
    return { a: shared * r.int(n ? Math.floor(most / 2) : 1, most), b: shared * r.int(n ? Math.floor(most / 2) : 1, most) }
  },
  worst: (n) => ({ a: n - 1 + (n % 2), b: n - 3 + (n % 2) }),
  approaches: [{ code: { js: `
function weightsFor(a, b) {
  let g = a, x = 1, y = 0;             //@ start
  let rest = b, nextX = 0, nextY = 1;  //@ start
  while (rest !== 0) {
    const times = Math.floor(g / rest);
    [g, rest] = [rest, g - times * rest];            //@ next
    [x, nextX] = [nextX, x - times * nextX];         //@ next
    [y, nextY] = [nextY, y - times * nextY];         //@ next
  }
  return [x, y];                       //@ end
}
` } }],
}
