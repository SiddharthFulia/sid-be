// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const some = (list) => (list.length > 6 ? `${list.slice(0, 5).join(', ')} and ${list.length - 5} more` : list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : `${list[0]}`)
export default {
  level: 'easy',
  sections: ['binary-search', 'range-queries'],
  call: {
    name: 'countLamps',
    takes: { ranges: { type: 'int[][]', label: 'First and last houses', min: 1, max: 1000000, least: 1, upTo: 50000, wide: 2, most: 5 } },
    gives: 'int[]',
    valid({ ranges }) {
      if (ranges.some((r) => r.length !== 2)) return 'Each helper needs exactly two house numbers, the first and the last.'
      if (ranges.some(([first, last]) => first > last)) return 'The first house of a helper must not have a larger number than the last.'
    },
  },
  examples: [
    { in: { ranges: [[5, 13], [1, 10], [14, 16], [20, 29]] }, out: [4, 4, 0, 2], why: 'From 5 to 13 the primes are 5, 7, 11 and 13. Up to 10 they are 2, 3, 5 and 7. From 14 to 16 there is none, and from 20 to 29 there are 23 and 29.' },
    { in: { ranges: [[7, 7], [8, 8]] }, out: [1, 0], why: 'A list may consist of a single house. 7 is prime, 8 is not.' },
    { in: { ranges: [[1, 1], [2, 3]] }, out: [0, 2], why: '1 is not a prime number. 2 and 3 both are.' },
  ],
  cases: [
    { name: 'Only house number 1', in: { ranges: [[1, 1]] } },
    { name: 'The same list three times', in: { ranges: [[10, 20], [10, 20], [10, 20]] } },
    { name: 'Both ends are prime', in: { ranges: [[11, 29], [3, 5], [2, 2]] } },
    { name: 'No end is prime', in: { ranges: [[12, 28], [4, 6], [24, 28]] } },
    { name: 'Squares of primes', in: { ranges: [[9, 9], [25, 25], [49, 49], [121, 121]] } },
    { name: 'One list inside the other', in: { ranges: [[1, 60], [20, 40]] } },
    { name: 'The end of the street', in: { ranges: [[999983, 1000000], [999984, 1000000]] } },
    { name: 'The whole street', in: { ranges: [[1, 1000000]] } },
  ],
  large: [1000, 50000],
  random(r, n) {
    const top = n ? 1000000 : 40
    return { ranges: r.list(n || r.int(1, 5), () => { const a = r.int(1, top), b = r.int(1, top); return [Math.min(a, b), Math.max(a, b)] }) }
  },
  worst: (n) => ({ ranges: Array.from({ length: n }, (_, i) => [1 + (i % 7), 1000000]) }),
  approaches: [{ code: { js: `
function countLamps(ranges) {
  let top = 0;
  for (const [, last] of ranges) if (last > top) top = last;
  const prime = new Uint8Array(top + 1).fill(1);
  prime[0] = prime[1] = 0;
  for (let p = 2; p * p <= top; p++) {
    if (!prime[p]) continue;
    for (let m = p * p; m <= top; m += p) prime[m] = 0;
  }
  const count = new Int32Array(top + 1);         //@ begin
  for (let x = 1; x <= top; x++) {
    count[x] = count[x - 1] + prime[x];          //@ walk
  }
  const lamps = [];
  for (const [first, last] of ranges) {
    lamps.push(count[last] - count[first - 1]);  //@ ask
  }
  return lamps;                                  //@ end
}
` } }],
}
