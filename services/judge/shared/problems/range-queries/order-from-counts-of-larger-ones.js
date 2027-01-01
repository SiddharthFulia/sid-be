// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'finalPlaces',
    takes: { better: { type: 'int[]', label: 'Earlier singers who were better', min: 0, max: 49999, least: 1, upTo: 50000, most: 7 } },
    gives: 'int[]',
    valid({ better }) {
      const i = better.findIndex((c, k) => c > k)
      return i < 0 ? undefined : `Better: only ${i === 0 ? 'nobody' : i} sang before singer ${i}, so ${better[i]} cannot be right.`
    },
  },
  examples: [
    { in: { better: [0, 0, 2, 1, 0, 3, 2] }, out: [6, 2, 7, 4, 1, 5, 3], why: 'Singer 6 came last and two of all the others were better, so it is place 3. Singer 4 beat everybody before and nobody later was better either: place 1.' },
    { in: { better: [0, 1, 1, 0] }, out: [2, 4, 3, 1], why: 'After three songs the places were 1, 3 and 2. Then the last singer beat them all, and each one moved down by one.' },
    { in: { better: [0, 1, 2] }, out: [1, 2, 3], why: 'Each one was worse than all before. The places are the order of the songs.' },
  ],
  cases: [
    { name: 'A single singer', in: { better: [0] } },
    { name: 'Better every time', in: { better: [0, 0, 0, 0, 0, 0] } },
    { name: 'Worse every time', in: { better: [0, 1, 2, 3, 4, 5, 6] } },
    { name: 'The last one wins', in: { better: [0, 1, 2, 3, 0] } },
    { name: 'The first one falls to the end', in: { better: [0, 0, 1, 2, 3] } },
    { name: 'Always in the middle', in: { better: [0, 1, 1, 2, 2, 3, 3] } },
    { name: 'First and last in turn', in: { better: [0, 1, 0, 3, 0, 5, 0] } },
    { name: 'One more than a power of two', in: { better: [0, 1, 0, 2, 4, 3, 1, 7, 5, 0, 10, 6, 6, 2, 13, 9, 16] } },
    { name: 'Each one is beaten by all before', in: { better: [0, 1, 2, 3, 4] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 7)) { return { better: range(0, n).map((i) => r.int(0, i)) } },
  worst: (n) => ({ better: range(0, n).map(() => 0) }),
  approaches: [{ code: { js: `
function finalPlaces(better) {
  const n = better.length;
  let size = 1;
  while (size < n) size *= 2;
  const free = new Int32Array(2 * size);
  for (let p = 0; p < n; p++) free[size + p] = 1;
  for (let p = size - 1; p > 0; p--) free[p] = free[2 * p] + free[2 * p + 1];   //@ begin
  const place = Array(n);
  for (let i = n - 1; i >= 0; i--) {
    let part = 1, skip = better[i];
    while (part < size) {
      free[part]--;                           //@ down
      part *= 2;                              //@ left
      if (skip >= free[part]) {
        skip -= free[part];                   //@ right
        part++;                               //@ right
      }
    }
    free[part]--;                             //@ give
    place[i] = part - size + 1;               //@ give
  }
  return place;                               //@ end
}
` } }],
}
