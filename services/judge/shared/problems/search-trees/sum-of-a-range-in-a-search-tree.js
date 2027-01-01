// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const kidsOf = (cells) => {
  const kids = cells.map(() => [null, null])
  let at = 1
  cells.forEach((v, i) => { if (v !== null) for (let side = 0; side < 2; side++, at++) if (at < cells.length && cells[at] !== null) kids[i][side] = at })
  return kids
}
const treeFrom = (sorted, top) => {
  const out = [], waiting = [[0, sorted.length - 1]]
  for (const [lo, hi] of waiting) {
    if (lo > hi) { out.push(null); continue }
    const middle = top(lo, hi)
    out.push(sorted[middle])
    waiting.push([lo, middle - 1], [middle + 1, hi])
  }
  while (out.at(-1) === null) out.pop()
  return out
}
const misplaced = (cells) => {
  const kids = kidsOf(cells), waiting = cells.length ? [[0, -Infinity, Infinity]] : []
  for (const [i, low, high] of waiting) {
    if (cells[i] <= low || cells[i] >= high) return cells[i]
    const [l, r] = kids[i]
    if (l !== null) waiting.push([l, low, cells[i]])
    if (r !== null) waiting.push([r, cells[i], high])
  }
  return undefined
}
export default {
  level: 'easy',
  call: {
    name: 'weightBetween',
    takes: {
      root: { type: 'tree', label: 'Search tree, level by level', min: 0, max: 1000000000, least: 0, upTo: 100000, most: 11 },
      low: { type: 'int', label: 'Lowest weight, low', min: 0, max: 1000000000 },
      high: { type: 'int', label: 'Highest weight, high', min: 0, max: 1000000000 },
    },
    gives: 'long',
    valid({ root, low, high }) {
      const odd = misplaced(root)
      if (odd !== undefined) return `Search tree: ${odd} is in the wrong place. Smaller values belong on the left, larger ones on the right.`
      return low > high ? 'The lowest weight must not be above the highest one.' : undefined
    },
  },
  examples: [
    { in: { root: [50, 24, 78, 10, 36, 60, 92, null, null, 30, 44], low: 30, high: 62 }, out: 220, why: '30 + 36 + 44 + 50 + 60. The parcel with 24 g is too light, but 30, 36 and 44 hang below it.' },
    { in: { root: [50, 24, 78, 10, 36, 60, 92, null, null, 30, 44], low: 61, high: 77 }, out: 0, why: 'No parcel weighs between 61 and 77 g.' },
    { in: { root: [8, 5, null, 2], low: 0, high: 8 }, out: 15, why: 'All three fit. The 8 is exactly as heavy as allowed.' },
  ],
  cases: [
    { name: 'No parcels', in: { root: [], low: 1, high: 5 } },
    { name: 'One parcel, both bounds equal', in: { root: [7], low: 7, high: 7 } },
    { name: 'All too heavy', in: { root: [40, 20, 60], low: 1, high: 9 } },
    { name: 'All too light', in: { root: [40, 20, 60], low: 61, high: 90 } },
    { name: 'A sum beyond 32 bits', in: { root: [999999999, 999999998, 1000000000], low: 0, high: 1000000000 } },
    { name: 'The only one that fits hangs far down', in: { root: [90, 10, null, null, 80, 20, null, null, 50], low: 40, high: 60 } },
    { name: 'The bounds are parcels', in: { root: [50, 25, 75, 12, 37, 62, 87], low: 25, high: 62 } },
    { name: 'A branch to the right', in: { root: [1, null, 2, null, 3, null, 4, null, 5], low: 2, high: 4 } },
    { name: 'Only weights of 0', in: { root: [5, 0, 9], low: 0, high: 0 } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(0, 11)) {
    const least = n > 100 ? 100 : 1, most = n > 100 ? 9000 : 9
    let x = r.int(0, 5)
    const sorted = r.list(n, () => { x += r.int(least, most); return x }), [a, b] = [r.int(0, x + 3), r.int(0, x + 3)]
    return { root: treeFrom(sorted, r.int), low: Math.min(a, b), high: Math.max(a, b) }
  },
  worst(n) {
    const long = Math.min(483, n >> 3), third = Math.floor(n / 3)
    return { root: treeFrom(Array.from({ length: n }, (_, i) => 3 * i), (lo, hi) => (hi > n - 1 - long ? hi : (lo + hi) >> 1)), low: 3 * third, high: 6 * third }
  },
  approaches: [{ code: { js: `
function weightBetween(root, low, high) {
  let sum = 0;                                   //@ start
  const waiting = [root];                        //@ start
  while (waiting.length > 0) {
    const node = waiting.pop();
    if (!node) continue;
    if (low <= node.value && node.value <= high) {
      sum += node.value;                         //@ fits
    }
    if (node.value < high) waiting.push(node.right);   //@ right
    if (node.value > low) waiting.push(node.left);     //@ left
  }
  return sum;                                    //@ done
}
` } }],
}
