// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const powerBelow = (n) => 2 ** Math.floor(Math.log2(n))
export default {
  level: 'easy',
  call: {
    name: 'fillNotebook',
    takes: { takings: { type: 'int[]', label: 'Takings of each hour', min: 0, max: 1000, least: 1, upTo: 65536, most: 8 } },
    gives: 'int[]',
    valid({ takings }) {
      if (powerBelow(takings.length) !== takings.length) return 'The number of hours has to be a power of two: 1, 2, 4, 8 and so on.'
      return undefined
    },
  },
  examples: [
    { in: { takings: [5, 3, 8, 2, 0, 6, 1, 9] }, out: [0, 34, 18, 16, 8, 10, 6, 10, 5, 3, 8, 2, 0, 6, 1, 9], why: 'The whole day has 34. The halves have 18 and 16, the quarters 8, 10, 6 and 10. Then come the eight hours themselves.' },
    { in: { takings: [40, 7, 12, 30] }, out: [0, 89, 47, 42, 40, 7, 12, 30], why: 'Place 2 has hours 0 and 1, place 3 has hours 2 and 3. Together that is place 1.' },
    { in: { takings: [15, 25] }, out: [0, 40, 15, 25], why: 'The halves are single hours already.' },
  ],
  cases: [
    { name: 'A single hour', in: { takings: [7] } },
    { name: 'Nothing was sold', in: { takings: [0, 0, 0, 0] } },
    { name: 'All hours equal', in: { takings: [1, 1, 1, 1, 1, 1, 1, 1] } },
    { name: 'Only the first hour', in: { takings: [9, 0, 0, 0, 0, 0, 0, 0] } },
    { name: 'Only the last hour', in: { takings: [0, 0, 0, 0, 0, 0, 0, 9] } },
    { name: 'Growing takings', in: { takings: range(1, 17) } },
    { name: 'Largest takings', in: { takings: range(0, 64).map(() => 1000) } },
  ],
  large: [1024, 65536],
  random(r, size) {
    const n = size === undefined ? r.pick([1, 2, 4, 4, 8, 8]) : powerBelow(size)
    return { takings: r.list(n, () => r.int(0, size === undefined ? 20 : 1000)) }
  },
  worst: (size) => ({ takings: range(0, powerBelow(size)).map((i) => (i * 37) % 1001) }),
  approaches: [{ code: { js: `
function fillNotebook(takings) {
  const n = takings.length, book = Array(2 * n).fill(0);   //@ begin
  for (let i = 0; i < n; i++) book[n + i] = takings[i];    //@ copy
  for (let i = n - 1; i > 0; i--) {
    book[i] = book[2 * i] + book[2 * i + 1];      //@ join
  }
  return book;                                    //@ end
}
` } }],
}
