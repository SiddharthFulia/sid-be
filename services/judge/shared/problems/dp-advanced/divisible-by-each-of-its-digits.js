// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const ONE_TABLE = `
const parts = [], joined = [], table = [];
for (let m = 1; m <= 2520; m++) if (2520 % m === 0) parts.push(m);
const gcd = (a, b) => (b ? gcd(b, a % b) : a);

function build(longest) {
  for (const m of parts) {
    const row = [];
    for (let d = 0; d < 10; d++) row.push(parts.indexOf(d ? (m / gcd(m, d)) * d : m));
    joined.push(row);
  }
  for (let left = 1; left < longest; left++) {
    table[left] = joined.map((row) => {
      const ways = new Float64Array(252);
      for (let r = 0; r < 252; r++) {
        for (let d = 0; d < 10; d++) {
          const now = 10 * r + d;
          if (left === 1) ways[r] += now % parts[row[d]] === 0 ? 1 : 0;       //@ one
          else ways[r] += table[left - 1][row[d]][now % 252];     //@ more
        }
      }
      return ways;
    });
  }
}

function below(x) {
  const digits = [...String(x)].map(Number);
  let total = 0, rest = 0, common = 0;
  digits.forEach((digit, i) => {
    const left = digits.length - 1 - i;
    for (let d = 0; d < digit; d++) {
      const now = 10 * rest + d, all = joined[common][d];
      if (left > 0) total += table[left][all][now % 252];         //@ add
      else if (now % parts[all] === 0) total++;    //@ last
    }
    rest = (10 * rest + digit) % 252;
    common = joined[common][digit];
  });
  return total;
}

function fairPacks(first, last) {
  if (!joined.length) build(17);
  return first.map((a, i) => below(last[i] + 1) - below(a));      //@ answer
}
`
export default {
  level: 'very hard',
  sections: ['numbers', 'number-theory'],
  call: {
    name: 'fairPacks',
    takes: {
      first: { type: 'long[]', label: 'From', min: 1, max: 1e15, least: 1, upTo: 1000, most: 2 },
      last: { type: 'long[]', label: 'To', min: 1, max: 1e15, least: 1, upTo: 1000, most: 2 },
    },
    gives: 'long[]',
    valid({ first, last }) {
      if (first.length !== last.length) return 'Each question needs a first and a last number.'
      if (first.some((a, i) => a > last[i])) return 'No first number may be larger than the last one of its question.'
    },
  },
  examples: [
    { in: { first: [300, 60], last: [330, 80] }, out: [7, 5], why: 'From 300 to 330 these are 300, 303, 306, 312, 315, 324 and 330. From 60 to 80 they are 60, 66, 70, 77 and 80.' },
    { in: { first: [22], last: [29] }, out: [2], why: '22 and 24. For 22 it is enough that 2 divides it, and the digit counts only once.' },
    { in: { first: [1, 7000], last: [9000, 7099] }, out: [721, 5], why: 'Up to 9000 about 8 out of 100 packs are fair, 721 in all. From 7000 to 7099 there are only 7000, 7007, 7035, 7070 and 7077.' },
  ],
  hidden: [
    { name: 'A single fair pack', in: { first: [1212], last: [1212] }, breaks: 'Leaving out one end of the range. The first number and the last one both count.', catches: ['Leaves out the first number'] },
    { name: 'The largest pack', in: { first: [1e15], last: [1e15] }, breaks: 'A table for 15 digits only. This number has 16, and the first one behind it is needed too.', catches: ['Takes a 0 as unfair', 'Leaves out the first number'] },
    { name: 'Full of zeros', in: { first: [1000, 2000, 7000], last: [1030, 2020, 7007] }, breaks: 'Dividing by 0, or calling each number with a 0 unfair.', catches: ['Takes a 0 as unfair', 'Leaves out the first number'] },
    { name: 'The same digit twice', in: { first: [55, 222], last: [99, 250] }, breaks: 'Multiplying the digits. 55 can be divided by 5, but not by 5 · 5.', catches: ['Divides by the product of the digits'] },
    { name: 'Fives at the end', in: { first: [510, 5050], last: [560, 5150] }, breaks: 'A remainder that no longer knows the last digit. Divisible by 5 can only be told from there.', catches: ['Keeps only the remainder by 252'] },
    { name: 'Over a power of ten', in: { first: [990, 9, 95], last: [1015, 9, 105] }, breaks: 'Two ends with a different number of digits.', catches: ['Takes a 0 as unfair'] },
    { name: 'Up to 60,000', in: { first: [1, 48, 30000], last: [60000, 50000, 30000] }, breaks: 'Groups that forget the common multiple, and ranges that lie inside each other.', catches: ['Divides by the product of the digits', 'Keeps only the remainder by 252'] },
    { name: 'Short ranges, large numbers', size: 1, make: (r, n) => ({ first: r.list(n, () => 987654300000), last: r.list(n, () => 987654400000) }), breaks: 'A remainder of the whole number that is calculated wrongly. Twelve digits are far beyond 32 bits.', catches: ['Keeps only the remainder by 252'] },
    { name: '1,000 questions about small packs', size: 1000, make: (r, n) => { const first = r.ints(n, 1, 200); return { first, last: first.map((a) => a + r.int(0, 100)) } }, breaks: 'Leaving out the first number, or answers in another order than the questions.', catches: ['Leaves out the first number', 'Takes a 0 as unfair'] },
    { name: 'One question about all packs', size: 1, make: (r, n) => ({ first: Array(n).fill(1), last: Array(n).fill(1e15) }), breaks: 'Looking at each number. At a billion of them in a second this takes more than eleven days.', catches: ['one-after-the-other'] },
    { name: 'Most questions, large ranges', size: 1000, make: 'worst', breaks: 'Counting anew for every question. That makes 2,000 walks through all digits and groups.', catches: ['one-after-the-other', 'groups-of-beginnings'] },
    { name: 'Most questions, close to the end', size: 1000, make: (r, n) => ({ first: r.list(n, () => 1e15 - r.int(1e12, 9e14)), last: r.list(n, () => 1e15 - r.int(0, 1e11)) }), breaks: 'Keeping results only for a number of digits that was met before, but not for the free places inside.', catches: ['one-after-the-other', 'groups-of-beginnings'] },
  ],
  random: (r, n = r.int(1, 2)) => { const first = r.list(n, () => r.int(1, r.pick([40, 400, 3000]))); return { first, last: first.map((a) => a + r.int(0, 300)) } },
  worst: (n) => { let x = 12345; const next = () => { x = (x * 1103 + 12347) % 1000003; return x }; const first = range(0, n).map(() => 1 + next() * 400000000 + next()); return { first, last: first.map((a) => a + next() * 500000000 + next()) } },
  approaches: [{ code: { js: ONE_TABLE } }],
}
