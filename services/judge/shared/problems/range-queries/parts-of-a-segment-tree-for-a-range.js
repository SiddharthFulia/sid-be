// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const powerBelow = (n) => 2 ** Math.floor(Math.log2(n))
export default {
  level: 'easy',
  call: {
    name: 'partsOf',
    takes: {
      n: { type: 'int', label: 'Places, a power of two', min: 1, max: 1073741824, most: 8 },
      first: { type: 'int', label: 'First place of the range', min: 0, max: 1073741823 },
      last: { type: 'int', label: 'Last place of the range', min: 0, max: 1073741823 },
    },
    gives: 'int[][]',
    valid({ n, first, last }) {
      if (powerBelow(n) !== n) return 'Places: take a power of two, such as 1, 2, 4 or 8.'
      if (first > last) return 'The range ends before it begins.'
      if (last >= n) return `Last place of the range: with ${n} places the last one is ${n - 1}.`
      return undefined
    },
  },
  examples: [
    { in: { n: 8, first: 1, last: 6 }, out: [[1, 1], [2, 3], [4, 5], [6, 6]], why: 'The halves 0 to 3 and 4 to 7 both reach too far. The pairs 2 to 3 and 4 to 5 fit. Places 1 and 6 remain and stand alone.' },
    { in: { n: 8, first: 2, last: 7 }, out: [[2, 3], [4, 7]], why: 'The right half fits as a whole. Listing 4 to 5 and 6 to 7 instead would be one part too many.' },
    { in: { n: 4, first: 1, last: 2 }, out: [[1, 1], [2, 2]], why: 'Places 1 and 2 are neighbours, but no stored part holds just these two. The pairs are 0 to 1 and 2 to 3.' },
    { in: { n: 8, first: 0, last: 7 }, out: [[0, 7]], why: 'The whole list is a stored part itself.' },
  ],
  cases: [
    { name: 'A single place in the list', in: { n: 1, first: 0, last: 0 } },
    { name: 'A pair that is stored', in: { n: 8, first: 4, last: 5 } },
    { name: 'A pair that is not stored', in: { n: 8, first: 3, last: 4 } },
    { name: 'Left half', in: { n: 8, first: 0, last: 3 } },
    { name: 'All but the last place', in: { n: 16, first: 0, last: 14 } },
    { name: 'All but the first place', in: { n: 16, first: 1, last: 15 } },
    { name: 'Two parts on every level', in: { n: 64, first: 1, last: 62 } },
    { name: 'Four places across the middle', in: { n: 32, first: 14, last: 17 } },
    { name: 'One place in a long list', in: { n: 1024, first: 700, last: 700 } },
  ],
  large: [1024, 1048576, 1073741824],
  random(r, size) {
    const n = size === undefined ? r.pick([1, 2, 4, 8, 8, 8]) : powerBelow(size), first = r.int(0, n - 1)
    return { n, first, last: r.int(first, n - 1) }
  },
  worst(size) { const n = powerBelow(size); return { n, first: 1, last: n - 2 } },
  approaches: [{ code: { js: `
function partsOf(n, first, last) {
  const parts = [];

  function visit(a, b) {
    if (b < first || last < a) return;                  //@ outside
    if (first <= a && b <= last) {
      parts.push([a, b]);                               //@ whole
      return;
    }
    const middle = Math.floor((a + b) / 2);             //@ cut
    visit(a, middle);                                   //@ cut
    visit(middle + 1, b);                               //@ cut
  }

  visit(0, n - 1);
  return parts;                                         //@ done
}
` } }],
}
