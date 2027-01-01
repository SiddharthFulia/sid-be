// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['arrays'],
  call: {
    name: 'inBoth',
    takes: {
      a: { type: 'int[]', label: 'First list', min: -1000000000, max: 1000000000, least: 0, upTo: 100000, most: 8 },
      b: { type: 'int[]', label: 'Second list', min: -1000000000, max: 1000000000, least: 0, upTo: 100000, most: 8 },
    },
    gives: 'int[]',
  },
  examples: [
    { in: { a: [5, 8, 2, 8, 11], b: [8, 3, 5, 3] }, out: [5, 8], why: '5 and 8 are in both lists. The 8 is listed once, although the first list has it twice. The 3 is double, but only in the second list.' },
    { in: { a: [4, 9, 1], b: [6, 2] }, out: [], why: 'No value of the first list occurs in the second.' },
    { in: { a: [0, 7], b: [7, 0, 7] }, out: [0, 7], why: 'Both values are in both lists. 0 is a value like any other.' },
  ],
  cases: [
    { name: 'First list empty', in: { a: [], b: [1, 2] } },
    { name: 'Second list empty', in: { a: [3], b: [] } },
    { name: 'The same list twice', in: { a: [3, 1, 2], b: [3, 1, 2] } },
    { name: 'The same values in reverse', in: { a: [1, 2, 3, 4], b: [4, 3, 2, 1] } },
    { name: 'Only the largest value is shared', in: { a: [1, 9], b: [2, 9, 5] } },
    { name: 'Doubles in both', in: { a: [6, 6, 6], b: [6, 6] } },
    { name: 'One digit and two digits', in: { a: [9, 10, 100], b: [100, 9] } },
    { name: 'Smallest and largest', in: { a: [-1000000000, 5, 1000000000], b: [1000000000, 0, -1000000000] } },
  ],
  large: [1000, 100000],
  same: 'any order',
  random(r, n = r.int(0, 8)) {
    const far = n > 20 ? 2 * n : 6
    return { a: r.ints(n, -far, far), b: r.ints(n > 20 ? n : r.int(0, 8), -far, far) }
  },
  worst: (n) => ({ a: range(0, n).map((i) => (i * 7919) % 1000003), b: range(0, n).map((i) => 2000000 + ((i * 7919) % 1000003)) }),
  approaches: [{ code: { js: `
function inBoth(a, b) {
  const left = new Set(a);     //@ set
  const found = [];
  for (const y of b) {
    if (left.has(y)) {         //@ look
      left.delete(y);          //@ take
      found.push(y);           //@ take
    }
  }
  return found;                //@ end
}
` } }],
}
