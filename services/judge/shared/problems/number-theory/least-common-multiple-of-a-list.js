// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const common = (a, b) => (b ? common(b, a % b) : a)
const MOST = 999999999999999
export default {
  level: 'easy',
  sections: ['numbers'],
  call: {
    name: 'terraceLength',
    takes: { boards: { type: 'int[]', label: 'Boards', min: 1, max: 1000000, least: 1, upTo: 100000, most: 5 } },
    gives: 'long',
    valid: ({ boards }) => { let all = 1; for (const b of boards) { all = all / common(all, b) * b; if (all > MOST) return 'Boards: the terrace would get longer than 15 digits.' } return undefined },
  },
  examples: [
    { in: { boards: [4, 6, 10] }, out: 60, why: '15 boards of 4, 10 boards of 6 and 6 boards of 10. The product 240 works too, but it is four times as long.' },
    { in: { boards: [9, 6, 18, 2] }, out: 18, why: '2, 6 and 9 fit into 18 without a rest, so one board of the longest kind is enough.' },
    { in: { boards: [7, 5] }, out: 35, why: '7 and 5 have no factor in common. Then nothing is shorter than their product.' },
    { in: { boards: [8, 12] }, out: 24, why: 'Three boards against two. The two lengths share the factor 4, and it is needed only once.' },
  ],
  cases: [
    { name: 'A single row', in: { boards: [12] } },
    { name: 'Boards of one centimetre', in: { boards: [1, 1, 1] } },
    { name: 'The same length in all rows', in: { boards: [9, 9, 9, 9] } },
    { name: 'Each length divides the next one', in: { boards: [3, 6, 12, 24, 48] } },
    { name: 'Higher powers of 2 and 3', in: { boards: [8, 27, 12, 18] } },
    { name: 'The largest comes first', in: { boards: [16, 10, 4, 1] } },
    { name: 'All lengths from 1 to 16', in: { boards: range(1, 17) } },
    { name: 'Two primes, past 32 bits', in: { boards: [65537, 65539] } },
    { name: 'A product past 53 bits', in: { boards: [958975, 891157, 958975] } },
    { name: 'Longest boards, much in common', in: { boards: [999983, 1000000, 750000, 999983] } },
  ],
  large: [100, 5000, 100000],
  random(r, n) {
    if (!n) return { boards: r.list(r.int(1, 4), () => r.pick([1, 2, 3, 4, 5, 6, 8, 9, 10, 12, 15])) }
    // Divisors of one large number, so that the answer stays short
    const parts = [2, 2, 2, 2, 2, 2, 3, 3, 3, 5, 5, 7, 11, 13, 17, 19, 23, 29, 31]
    return { boards: r.list(n, () => { let b = 1; for (const p of r.shuffle(parts)) { if (b * p > 1000000) break; b *= p } return b }) }
  },
  worst: (n) => ({ boards: range(0, n).map((i) => [999979, 999983, 945, 105, 999979, 9][i % 6]) }),
  approaches: [{ code: { js: `
function commonDivisor(a, b) {
  while (b > 0) [a, b] = [b, a % b];
  return a;
}

function terraceLength(boards) {
  let length = 1;
  for (const board of boards) {
    const divisor = commonDivisor(length, board);   //@ divisor
    length = length / divisor * board;              //@ join
  }
  return length;                       //@ end
}
` } }],
}
