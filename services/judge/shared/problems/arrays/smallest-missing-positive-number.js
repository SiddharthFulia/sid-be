// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  call: {
    name: 'smallestFree',
    takes: { tags: { type: 'int[]', label: 'Numbers in use', min: -1000000000, max: 1000000000, least: 1, upTo: 100000, most: 8 } },
    gives: 'int',
  },
  examples: [
    { in: { tags: [3, 7, -1, 1, 4, 3, 2, 12] }, out: 5, why: '1, 2, 3 and 4 are in the list, the 3 even twice. 5 is not. That 7 and 12 are taken as well does not matter.' },
    { in: { tags: [6, 8, 7] }, out: 1, why: 'Counting begins at 1, not at the smallest number in the list. 1 is free.' },
    { in: { tags: [2, 1, 3] }, out: 4, why: 'No gap up to 3, so the next number is one more than the list is long.' },
    { in: { tags: [0, -5] }, out: 1, why: '0 and negative numbers are typing mistakes. The first tag is a 1.' },
  ],
  cases: [
    { name: 'A single 1', in: { tags: [1] } },
    { name: 'A single 2', in: { tags: [2] } },
    { name: 'Every number equal', in: { tags: [1, 1, 1, 1] } },
    { name: 'All there, turned around', in: { tags: [5, 4, 3, 2, 1] } },
    { name: 'No 1 in the list', in: { tags: [4, 2, 3, 3] } },
    { name: 'Doubles before the gap', in: { tags: [2, 1, 4, 2, 1] } },
    { name: 'A long chain of swaps', in: { tags: [3, 4, 2, 1] } },
    { name: 'The gap is the number n', in: { tags: [2, 9, 3, 1] } },
    { name: 'Numbers with one and two digits', in: { tags: [10, 2, 1, 9, 3, 4, 5, 6, 7, 8] } },
    { name: 'Largest and smallest numbers', in: { tags: [1000000000, 1, -1000000000, 1000000000, 2] } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 8)) {
    const tags = r.shuffle(range(1, n + 1))
    if (r.chance(0.3)) return { tags }
    if (n <= 8 && r.chance(0.25)) return { tags: tags.map((x) => x + r.int(0, 1)) }
    const wild = n > 8 ? 1000000000 : 12, from = r.chance(0.5) ? 0 : n >> 1
    return { tags: tags.map((x) => (x > from && r.chance(0.35) ? (r.chance(0.4) ? r.pick(tags) : r.int(-2, wild)) : x)) }
  },
  worst: (n) => ({ tags: range(0, n).map((i) => n - i) }),
  approaches: [{ code: { js: `
function smallestFree(tags) {
  const n = tags.length;                          //@ homes
  for (let i = 0; i < n; i++) {
    let v = tags[i];                              //@ stay
    while (v >= 1 && v <= n && tags[v - 1] !== v) {
      tags[i] = tags[v - 1];                      //@ swap
      tags[v - 1] = v;                            //@ swap
      v = tags[i];                                //@ swap
    }
  }
  for (let i = 0; i < n; i++) {
    if (tags[i] !== i + 1) return i + 1;          //@ gap
  }
  return n + 1;                                   //@ full
}
` } }],
}
