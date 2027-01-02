// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOST = 1000000000000
const primeUpTo = (n) => { for (let p = n % 2 ? n : n - 1; ; p -= 2) { let d = 3; while (d * d <= p && p % d) d += 2; if (d * d > p) return p } }
export default {
  level: 'medium',
  sections: ['arrays'],
  call: {
    name: 'stacks',
    takes: { cans: { type: 'long', label: 'Cans', min: 1, max: MOST, most: 99 } },
    gives: 'long[]',
  },
  examples: [
    { in: { cans: 27 }, out: [4, 6, 2], why: '27, 13 + 14, 8 + 9 + 10 and 2 + 3 + 4 + 5 + 6 + 7. The last one has 6 layers, with 2 cans on top.' },
    { in: { cans: 32 }, out: [1, 1, 32], why: 'Only the single layer with all 32 cans works. So that is the highest stack as well.' },
    { in: { cans: 55 }, out: [4, 10, 1], why: '55, 27 + 28, 9 + 10 + 11 + 12 + 13 and all numbers from 1 to 10.' },
  ],
  hidden: [
    { name: 'A single can', in: { cans: 1 }, breaks: 'Beginning with two layers. One can is a stack of one layer.', catches: ['Puts an empty layer on top'] },
    { name: 'A power of two', in: { cans: 64 }, breaks: 'Counting every divisor. 64 has seven of them, but 1 is the only odd one.', catches: ['Counts even divisors as well'] },
    { name: 'The square of seven', in: { cans: 49 }, breaks: 'Counting a divisor twice that is its own partner. 7 · 7 is one stack, not two.', catches: ['Counts the middle divisor twice'] },
    { name: 'An even number with a square inside', in: { cans: 36 }, breaks: 'The same after the twos are taken out. 3 · 3 is left of 36, and there are 3 ways.', catches: ['Counts the middle divisor twice'] },
    { name: 'One can on top', in: { cans: 66 }, breaks: 'Going one layer too far. 1 to 11 make 66, and with 12 layers nothing would stand on top.', catches: ['Puts an empty layer on top'] },
    { name: 'A higher stack than the root says', in: { cans: 78 }, breaks: 'Ending at the root, which is below 9. The highest stack has 12 layers, from 1 to 12.', catches: ['Stops at the root of n'] },
    { name: 'A prime number', in: { cans: 83 }, breaks: 'Believing that a prime number cannot be split. Here it is 41 + 42, and every odd number has such a stack.', catches: ['Takes the largest odd divisor as height', 'Tells the bottom layer'] },
    { name: 'Largest number of cans', size: MOST, make: (r, n) => ({ cans: n }), breaks: 'Moving a window over all sizes of a layer. There are half a trillion of them.', catches: ['move-a-window', 'Counts even divisors as well'] },
    { name: 'Largest prime number of cans', size: MOST, make: (r, n) => ({ cans: primeUpTo(n) }), want: ({ cans }) => [2, 2, (cans - 1) / 2], breaks: 'Hoping that the number gets smaller soon. With a prime all divisors up to the root are tried for nothing.', catches: ['move-a-window'] },
    { name: 'The square of a large prime', size: MOST, make: (r, n) => ({ cans: primeUpTo(Math.max(3, Math.floor(Math.sqrt(n)))) ** 2 }), breaks: 'Stopping just before the root. The only divisor in the middle is the root itself.', catches: ['Counts the middle divisor twice', 'move-a-window'] },
    { name: 'Highest stack of all', size: MOST, make: (r, n) => { let k = Math.floor(Math.sqrt(2 * n)); while (k * (k + 1) / 2 > n) k--; return { cans: k * (k + 1) / 2 } }, breaks: 'A bound for the layers that is a little too small. 1,414,213 layers with one can on top use all cans.', catches: ['Stops at the root of n', 'move-a-window'] },
    { name: 'Very many odd divisors', size: MOST, make: (r, n) => { let p = 1; for (const q of [3, 5, 7, 3, 11, 13, 5, 17, 3, 19, 23, 3]) if (p * q <= n) p *= q; return { cans: p } }, breaks: 'Counting pairs of divisors only once, or not finding the partner of a small one.', catches: ['move-a-window', 'Stops at the root of n'] },
    { name: 'Large numbers, by chance', size: MOST, make: 'random', breaks: 'Calculating in 32 bits, or trying every top layer.', catches: ['move-a-window'] },
  ],
  random: (r, size) => ({ cans: size ? r.int(Math.max(1, Math.floor(size / 2)), size) : r.pick([r.int(1, 99), r.int(1, 99), r.pick([45, 63, 75, 90, 81, 25, 21, 10])]) }),
  worst: (n) => ({ cans: n % 2 ? n : n - 1 }),
  approaches: [{ code: { js: `
function stacks(cans) {
  let odd = cans;
  while (odd % 2 === 0) odd /= 2;
  let ways = 0, layers = 1;              //@ begin
  for (let d = 1; d * d <= odd; d += 2) {
    if (odd % d !== 0) continue;         //@ divide
    ways++;                              //@ small
    layers = Math.max(layers, Math.min(d, 2 * cans / d));   //@ small
    const other = odd / d;
    if (other !== d) {
      ways++;                            //@ large
      layers = Math.max(layers, Math.min(other, 2 * cans / other));   //@ large
    }
  }
  const top = (cans - layers * (layers - 1) / 2) / layers;
  return [ways, layers, top];            //@ end
}
` } }],
}
