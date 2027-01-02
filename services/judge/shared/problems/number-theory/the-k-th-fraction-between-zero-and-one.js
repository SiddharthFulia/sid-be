// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const seen = new Map()
const knots = (n) => {
  if (seen.has(n)) return seen.get(n)
  const free = range(0, n + 1)
  for (let p = 2; p <= n; p++) if (free[p] === p) for (let m = p; m <= n; m += p) free[m] -= free[m] / p
  const total = free.slice(2).reduce((a, b) => a + b, 0)
  if (seen.size < 200) seen.set(n, total)
  return total
}
export default {
  level: 'very hard',
  sections: ['binary-search', 'numbers'],
  call: {
    name: 'kthKnot',
    takes: {
      n: { type: 'int', label: 'Most parts n', min: 2, max: 200000, most: 7 },
      k: { type: 'long', label: 'Knot k', min: 1, max: 12158598917, most: 17 },
    },
    gives: 'int[]',
    valid: ({ n, k }) => (k > knots(n) ? `With n = ${n} the rope has only ${knots(n).toLocaleString('en-US')} ${knots(n) === 1 ? 'knot' : 'knots'}.` : undefined),
  },
  examples: [
    { in: { n: 6, k: 8 }, out: [2, 3], why: 'The knots are at 1/6, 1/5, 1/4, 1/3, 2/5, 1/2, 3/5, 2/3, 3/4, 4/5 and 5/6. The eighth is at 2/3, and 4/6 is the same place.' },
    { in: { n: 5, k: 4 }, out: [2, 5], why: 'Before it come 1/5, 1/4 and 1/3.' },
    { in: { n: 7, k: 1 }, out: [1, 7], why: 'The smallest part is a seventh, so the first knot is there. The left end itself has no knot.' },
  ],
  hidden: [
    { name: 'A single knot', in: { n: 2, k: 1 }, breaks: 'Searching in an empty piece. There is only the knot in the middle.' },
    { name: 'The last knot of nine', in: { n: 9, k: 27 }, breaks: 'Counting the right end, or copies such as 6/9. The last one of the 27 knots is at 8/9.', catches: ['Counts copies like 2/4'] },
    { name: 'Right in the middle', in: { n: 10, k: 16 }, breaks: 'Counting 2/4, 3/6, 4/8 and 5/10 as knots of their own. The sixteenth of 31 knots has to be 1/2.', catches: ['Counts copies like 2/4', 'Looks at the left border of the piece again'] },
    { name: 'Not a multiple of an n-th', in: { n: 12, k: 20 }, breaks: 'Answering with a twelfth. The twentieth knot is at 3/7, and no twelfth is there.', catches: ['Answers with an n-th part'] },
    { name: 'Two knots very close together', in: { n: 100, k: 1523 }, breaks: 'Answering with the border of the piece. 50/99 lies only half a hundredth of the rope behind the middle.', catches: ['Answers with an n-th part', 'Takes copies by 6 away twice'] },
    { name: 'The first knot of the longest count', size: 200000, make: (r, n) => ({ n, k: 1 }), want: ({ n }) => [1, n], breaks: 'Returning the left end, 0/1. Lists of such fractions often begin there, but it has no knot.' },
    { name: 'The last of twelve billion', size: 200000, make: (r, n) => ({ n, k: knots(n) }), want: ({ n }) => [n - 1, n], breaks: 'Going from knot to knot, and a k that does not fit into 32 bits.', catches: ['knot-by-knot', 'Counts copies like 2/4'] },
    { name: 'Exactly the middle', size: 200000, make: (r, n) => ({ n, k: (knots(n) + 1) / 2 }), want: () => [1, 2], breaks: 'A count that is off by one. Left and right of the middle there are equally many knots.', catches: ['knot-by-knot', 'Takes copies by 6 away twice'] },
    { name: 'The next one after the middle', size: 200000, make: (r, n) => ({ n, k: (knots(n) + 1) / 2 + 1 }), want: ({ n }) => { const q = n % 2 ? n : n - 1; return [(q + 1) / 2, q] }, breaks: 'Comparing rounded decimals. This knot is less than three millionths of the rope behind the middle.', catches: ['knot-by-knot', 'Answers with an n-th part', 'Compares short decimals'] },
    { name: 'A prime number of parts', size: 199999, make: (r, n) => ({ n, k: r.int(Math.ceil(knots(n) / 2), knots(n)) }), breaks: 'Products in 32 bits: a guess times a lower number reaches 40 billion.', catches: ['knot-by-knot', 'Compares short decimals', 'Counts copies like 2/4'] },
    { name: 'Largest size, by chance', size: 200000, make: (r, n) => ({ n, k: r.int(Math.ceil(knots(n) * 0.6), knots(n)) }), breaks: 'Going from knot to knot. Here more than 7 billion knots come first.', catches: ['knot-by-knot', 'Compares short decimals', 'Takes copies by 6 away twice'] },
  ],
  random: (r, size) => { const n = size ?? r.int(2, 7); return { n: Math.max(2, n), k: r.int(1, knots(Math.max(2, n))) } },
  worst: (n) => ({ n: Math.max(2, n), k: knots(Math.max(2, n)) }),
  approaches: [{ code: { js: `
function gcd(a, b) {
  while (b !== 0) [a, b] = [b, a % b];
  return a;
}

function knotsUpTo(j, n, sign) {
  const row = new Array(n + 1).fill(0);  //@ row
  for (let q = 1; q <= n; q++) {
    row[q] = row[q - 1] + Math.floor(j * q / n);   //@ row
  }
  let knots = 0;                         //@ count
  for (let d = 1; d <= n; d++) knots += sign[d] * row[Math.floor(n / d)];   //@ count
  return knots;                          //@ count
}

function kthKnot(n, k) {
  const sign = new Array(n + 1).fill(0); //@ signs
  sign[1] = 1;                           //@ signs
  for (let d = 1; d <= n; d++) {
    if (sign[d] === 0) continue;
    for (let m = 2 * d; m <= n; m += d) sign[m] -= sign[d];   //@ signs
  }
  let low = 0, high = n, before = 0;
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2);   //@ guess
    const here = knotsUpTo(mid, n, sign);
    if (here < k) {
      low = mid;                         //@ further
      before = here;                     //@ further
    } else {
      high = mid;                        //@ nearer
    }
  }
  const near = [];                       //@ piece
  for (let q = 1; q <= n; q++) {
    const p = Math.floor(high * q / n);  //@ piece
    if (p * n > low * q && gcd(p, q) === 1) near.push([p, q]);   //@ piece
  }
  near.sort((x, y) => x[0] * y[1] - y[0] * x[1]);   //@ sort
  return near[k - before - 1];           //@ end
}
` } }],
}
