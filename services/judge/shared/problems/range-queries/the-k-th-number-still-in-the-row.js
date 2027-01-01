// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const list = (xs) => (xs.length < 2 ? `${xs[0] ?? ''}` : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`)
export default {
  level: 'hard',
  sections: ['binary-search'],
  call: {
    name: 'takenBooks',
    takes: {
      n: { type: 'int', label: 'Books on the shelf', min: 1, max: 50000, most: 8 },
      picks: { type: 'int[]', label: 'The k of each visitor', min: 1, max: 50000, least: 1, upTo: 50000, most: 8 },
    },
    gives: 'int[]',
    valid({ n, picks }) {
      if (picks.length > n) return `With ${n} books there can be at most ${n} visitors.`
      const i = picks.findIndex((k, j) => k > n - j)
      return i < 0 ? undefined : `Visitor ${i} wants book number ${picks[i]} from the left, but only ${n - i} are left.`
    },
  },
  examples: [
    { in: { n: 8, picks: [3, 6, 3, 4] }, out: [3, 7, 4, 6], why: 'First 3 goes. Then the sixth is 7, because 3 is missing. Of 1, 2, 4, 5, 6, 8 the third is 4. Of 1, 2, 5, 6, 8 the fourth is 6.' },
    { in: { n: 5, picks: [1, 1, 1, 1, 1] }, out: [1, 2, 3, 4, 5], why: 'Always the first one from the left. So they go in their order, and the shelf is empty.' },
    { in: { n: 6, picks: [6, 5, 1, 2] }, out: [6, 5, 1, 3], why: 'After 6, 5 and 1 the books 2, 3 and 4 are left. The second of them is 3.' },
  ],
  cases: [
    { name: 'A single book', in: { n: 1, picks: [1] } },
    { name: 'Always the last one', in: { n: 6, picks: [6, 5, 4, 3, 2, 1] } },
    { name: 'Always the second one', in: { n: 7, picks: [2, 2, 2, 2, 2, 2, 1] } },
    { name: 'The middle, then around it', in: { n: 9, picks: [5, 5, 4, 4, 3, 3, 2, 2, 1] } },
    { name: 'A gap of several books', in: { n: 8, picks: [3, 3, 3, 3, 3, 2] } },
    { name: 'One more than a power of two', in: { n: 17, picks: [17, 16, 9, 9, 1, 8] } },
    { name: 'Few visitors, many books', in: { n: 1000, picks: [1000, 1, 500, 500, 500, 999 - 4] } },
  ],
  large: [1000, 50000],
  random(r, size) {
    const n = size ?? r.int(1, 8), count = size ?? r.int(1, n), front = r.chance(0.3)
    return { n, picks: r.list(count, (i) => r.int(1, front ? Math.min(3, n - i) : n - i)) }
  },
  worst: (n) => ({ n, picks: range(0, n).map((i) => Math.max(1, n - i - (i % 2))) }),
  approaches: [{ code: { js: `
function takenBooks(n, picks) {
  const cell = Array.from({ length: n + 1 }, (_, i) => i & -i);   //@ begin
  let longest = 1;
  while (longest * 2 <= n) longest *= 2;

  return picks.map((k) => {
    let pos = 0;
    for (let jump = longest; jump > 0; jump >>= 1) {
      if (pos + jump <= n && cell[pos + jump] < k) {   //@ try
        pos += jump;                          //@ jump
        k -= cell[pos];                       //@ jump
      }
    }
    for (let i = pos + 1; i <= n; i += i & -i) cell[i]--;   //@ less
    return pos + 1;                           //@ take
  });
}
` } }],
}
