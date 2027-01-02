// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const hugeHeap = (r) => [1, 2].reduce((heap) => heap * 10n ** 15n + BigInt(r.int(0, 1e15 - 1)), BigInt(r.int(1e14, 1e15 - 1)))
const over = (heap, row) => Number(heap % BigInt(row))
const trueNotes = (r, n, most, heap) => { const rows = Array.from({ length: n }, () => r.int(1, most)); return { rows, left: rows.map((row) => over(heap, row)) } }
export default {
  level: 'very hard',
  call: {
    name: 'firstFalseNote',
    takes: {
      rows: { type: 'int[]', label: 'Length of the rows', min: 1, max: 1000000, least: 1, upTo: 100000, most: 8 },
      left: { type: 'int[]', label: 'Left over', min: 0, max: 999999, least: 1, upTo: 100000, most: 8 },
    },
    gives: 'int',
    valid({ rows, left }) {
      if (rows.length !== left.length) return 'Each note needs a length of the rows and a number of chestnuts left over.'
      const i = rows.findIndex((row, k) => left[k] >= row)
      return i >= 0 ? `With rows of ${rows[i]} at most ${rows[i] - 1} can be left over, not ${left[i]}.` : undefined
    },
  },
  examples: [
    { in: { rows: [6, 10, 15, 4], left: [5, 7, 2, 2] }, out: 4, why: '17 chestnuts would fit the first three notes. But rows of 6 with 5 left means an odd number, and rows of 4 with 2 left an even one.' },
    { in: { rows: [12, 18, 8], left: [7, 13, 7] }, out: 0, why: '31 chestnuts fit all three notes: 2 · 12 + 7, 18 + 13 and 3 · 8 + 7.' },
    { in: { rows: [2, 4, 8], left: [1, 3, 5] }, out: 3, why: 'If rows of 4 leave 3, rows of 8 leave 3 or 7. That 5 is odd as well does not help.' },
    { in: { rows: [1, 7, 7], left: [0, 3, 4] }, out: 3, why: 'Rows of 1 never leave anything, so the first note says nothing. Equal rows cannot leave 3 once and 4 the next time.' },
  ],
  hidden: [
    { name: 'One note, rows of one', in: { rows: [1], left: [0] }, breaks: 'Comparing with a note that does not exist, or looking for a prime in the 1 for ever.' },
    { name: 'The longest rows are a square', in: { rows: [25, 15], left: [7, 3] }, breaks: 'Ending the sieve one step too early. Then 25 counts as a prime, and the 5 in both lengths is not seen.', catches: ['Only compares equal rows'] },
    { name: 'The other one is far before', in: { rows: [14, 9, 25, 11, 21], left: [3, 1, 0, 5, 4] }, breaks: 'Comparing only with the note right before. Here the first and the last one clash, in rows of 7.', catches: ['Only looks at the note before', 'Only compares equal rows'] },
    { name: 'A low power after a high one', in: { rows: [16, 6, 8], left: [13, 1, 1] }, breaks: 'Forgetting the 16 when the single 2 of the 6 comes.', catches: ['Keeps the last power', 'Primes without their powers'] },
    { name: 'Six in between', in: { rows: [27, 6, 54], left: [20, 2, 2] }, breaks: 'Keeping the single 3 of the 6 in place of the 27. By 3 the last note looks true.', catches: ['Keeps the last power', 'Only looks at the note before'] },
    { name: 'Powers that grow', in: { rows: [2, 32, 96, 64], left: [1, 21, 53, 5] }, breaks: 'Staying with the first power seen of a prime. Rows of 2 know much less than rows of 32.', catches: ['Keeps the first power', 'Primes without their powers'] },
    { name: 'Different powers that agree', in: { rows: [9, 27, 3], left: [7, 25, 1] }, breaks: 'Comparing 7 with 25. Rows of 9 know 25 only as 7.', catches: ['Compares different powers as they are'] },
    { name: 'Nothing left over', in: { rows: [12, 30, 45], left: [0, 0, 5] }, breaks: 'Reading a stored 0 as “nothing known yet”. That nothing is left is news as well.', catches: ['Takes a rest of 0 for nothing known'] },
    { name: 'Full rows, and then four more', in: { rows: [16, 24, 5, 40], left: [0, 0, 1, 36] }, breaks: 'The same with a power of a prime. Rows of 8 left nothing twice, and now they leave 4.', catches: ['Takes a rest of 0 for nothing known', 'Primes without their powers'] },
    { name: 'Two false notes', in: { rows: [10, 15, 6, 35], left: [3, 3, 2, 1] }, breaks: 'Returning the last note that does not fit. The third one is false already.' },
    { name: 'Fifteen primes and a product', in: { rows: [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 94], left: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 15] }, breaks: 'Melting the notes into one large number. After 15 notes their common multiple has 18 digits, and JavaScript is no longer exact.', catches: ['Melts all notes into plain numbers'] },
    { name: 'One short of a full row', in: { rows: [1000000, 999999, 999998, 999997, 600000], left: [999999, 999998, 999997, 999996, 599999] }, breaks: 'Melting the longest rows into one number. Four of them are enough for a common multiple above 2^53.', catches: ['Melts all notes into plain numbers', 'Compares different powers as they are'] },
    { name: 'Largest size, all notes are true', size: 100000, make: (r, n) => trueNotes(r, n, 1000000, hugeHeap(r)), want: () => 0, breaks: 'Comparing every two notes: nothing contradicts here, so all 5 billion pairs are looked at. Or working out the heap in plain numbers, because it has 45 digits.', catches: ['every-two-notes', 'Compares different powers as they are', 'Melts all notes into plain numbers'] },
    { name: 'Largest size, only the last is false', size: 100000, make: (r, n) => { const heap = hugeHeap(r), { rows, left } = trueNotes(r, n, 999982, heap); const mid = n >> 1; rows[mid] = rows[n - 1] = 999983; left[mid] = over(heap, 999983); left[n - 1] = (left[mid] + 1) % 999983; return { rows, left } }, want: ({ rows }) => rows.length, breaks: 'Comparing every two notes, or only the last ones. Only the note in the middle has rows of 999,983 as well.', catches: ['every-two-notes', 'Only looks at the note before', 'Melts all notes into plain numbers'] },
    { name: 'Largest size, powers of two', size: 100000, make: (r, n) => { const heap = r.int(1, 1e15), rows = Array.from({ length: n }, () => 2 ** r.int(0, 18) * r.pick([1, 3])); rows[n >> 1] = 524288; rows[n - 1] = 262144; const left = rows.map((row) => heap % row); left[n - 1] = (left[n - 1] + 131072) % 262144; return { rows, left } }, want: ({ rows }) => rows.length, breaks: 'Comparing every two notes, or remembering a lower power than 2 to the power of 19. Up to 17 twos the last note looks true.', catches: ['every-two-notes', 'Primes without their powers', 'Keeps the first power'] },
  ],
  random: (r, n = r.int(1, 8)) => {
    const sizes = r.pick([[2, 3, 4, 6, 8, 9, 12, 16, 18], range(1, 41), [5, 10, 20, 25, 50, 75, 100]])
    const rows = Array.from({ length: n }, () => r.pick(sizes)), heap = r.int(0, 5000), left = rows.map((row) => heap % row)
    if (r.chance(0.7)) { const i = r.int(0, n - 1); left[i] = r.int(0, rows[i] - 1) }
    return { rows, left }
  },
  approaches: [{ code: { js: `
function firstFalseNote(rows, left) {
  const top = rows.reduce((a, b) => Math.max(a, b), 1);   //@ sieve
  const prime = new Int32Array(top + 1);                //@ sieve
  for (let k = 0; k <= top; k++) prime[k] = k;          //@ sieve
  for (let p = 2; p * p <= top; p++) {
    if (prime[p] === p) {
      for (let k = p * p; k <= top; k += p) prime[k] = p;
    }
  }
  const power = new Int32Array(top + 1).fill(1);
  const rest = new Int32Array(top + 1);
  for (let i = 0; i < rows.length; i++) {               //@ note
    let row = rows[i];                                  //@ note
    while (row > 1) {
      const p = prime[row];
      let q = 1;
      while (row % p === 0) {
        row /= p;
        q *= p;
      }
      const both = Math.min(q, power[p]);               //@ compare
      if (left[i] % both !== rest[p] % both) {          //@ compare
        return i + 1;                                   //@ found
      }
      if (q > power[p]) {
        power[p] = q;                                   //@ keep
        rest[p] = left[i] % q;                          //@ keep
      }
    }
  }
  return 0;                                             //@ end
}
` } }],
}
