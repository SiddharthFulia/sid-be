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
  sections: ['binary-trees'],
  call: {
    name: 'smallestGap',
    takes: { root: { type: 'tree', label: 'Search tree, level by level', min: 0, max: 1000000000, least: 2, upTo: 100000, most: 11 } },
    gives: 'int',
    valid({ root }) {
      const odd = misplaced(root)
      return odd === undefined ? undefined : `Search tree: ${odd} is in the wrong place. Smaller values belong on the left, larger ones on the right.`
    },
  },
  examples: [
    { in: { root: [50, 20, 80, 8, 42, 62, 95, null, null, null, null, 55] }, out: 5, why: 'The stations at 50 and 55 are 5 apart. In the tree they are three lines away from each other.' },
    { in: { root: [9, 3, 20] }, out: 6, why: 'From 3 to 9 it is 6, from 9 to 20 it is 11. There is no station at 0, so the 3 has no neighbour below it.' },
    { in: { root: [700, 300, null, null, 610, 480] }, out: 90, why: 'In rising order you read 300, 480, 610, 700. The last two are closest, and yet 610 hangs two lines below 700.' },
  ],
  cases: [
    { name: 'Two nodes, right child', in: { root: [7, null, 31] } },
    { name: 'Smallest and largest frequency', in: { root: [1000000000, 0] } },
    { name: 'Closest at the lower end', in: { root: [50, 20, 90, 18, 34, 70, 120] } },
    { name: 'Closest at the upper end', in: { root: [50, 20, 90, 5, 34, 70, 93] } },
    { name: 'The root and the last one before it', in: { root: [50, 10, 90, null, 30, 70, null, null, 48] } },
    { name: 'The root and the first one after it', in: { root: [50, 10, 90, null, 30, 70, null, null, null, 53] } },
    { name: 'A branch to the right', in: { root: [10, null, 40, null, 65, null, 77, null, 98] } },
    { name: 'A branch to the left', in: { root: [98, 90, null, 70, null, 40, null, 1] } },
    { name: 'All equally far apart', in: { root: [40, 20, 60, 10, 30, 50, 70] } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(2, 11)) {
    const [least, most] = n > 100 ? [1000, 9000] : [1, 40]
    let x = r.int(0, 60)
    return { root: treeFrom(r.list(n, () => { x += r.int(least, most); return x }), r.int) }
  },
  worst(n) {
    const long = Math.min(483, n >> 3)
    return { root: treeFrom(Array.from({ length: n }, (_, i) => 9 * i - (i === n - 1 ? 4 : 0)), (lo, hi) => (hi > n - 1 - long ? hi : (lo + hi) >> 1)) }
  },
  approaches: [{ code: { js: `
function smallestGap(root) {
  const waiting = [];
  let node = root, before = null, best = Infinity;
  while (node || waiting.length > 0) {
    while (node) {
      waiting.push(node);                        //@ left
      node = node.left;                          //@ left
    }
    node = waiting.pop();
    if (before !== null) {
      best = Math.min(best, node.value - before);   //@ gap
    }
    before = node.value;                         //@ step
    node = node.right;
  }
  return best;                                   //@ done
}
` } }],
}
