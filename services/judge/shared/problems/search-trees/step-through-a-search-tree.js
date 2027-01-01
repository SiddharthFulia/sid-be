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
const nodesOf = (cells) => cells.filter((x) => x !== null).length
export default {
  level: 'medium',
  sections: ['design'],
  call: {
    kind: 'class',
    name: 'TreeWalker',
    takes: {
      root: { type: 'tree', label: 'Search tree, level by level', min: 0, max: 1000000000, least: 0, upTo: 50000, most: 9 },
      calls: { type: 'calls', label: 'Calls, one after the other', least: 1, upTo: 50000, most: 12 },
    },
    does: { next: { gives: 'int' }, hasMore: { gives: 'bool' } },
    valid({ root, calls }) {
      const odd = misplaced(root), n = nodesOf(root)
      if (odd !== undefined) return `Search tree: ${odd} is in the wrong place. Smaller values belong on the left, larger ones on the right.`
      return calls.filter(([verb]) => verb === 'next').length > n ? `The tree has only ${n} values, so next cannot be called more often than that.` : undefined
    },
  },
  examples: [
    { in: { root: [25, 11, 40, 6, 18, 33, null, null, null, 14], calls: [['next'], ['next'], ['next'], ['hasMore'], ['next'], ['next']] }, out: [6, 11, 14, true, 18, 25], why: 'In rising order the results are 6, 11, 14, 18, 25, 33, 40. After 25 the speaker stops, so 33 and 40 are never needed.' },
    { in: { root: [7], calls: [['hasMore'], ['next'], ['hasMore']] }, out: [true, 7, false], why: 'After the only result there is nothing more.' },
    { in: { root: [], calls: [['hasMore']] }, out: [false], why: 'An empty tree has no results at all.' },
  ],
  cases: [
    { name: 'All results, then nothing more', in: { root: [4, 2, 6, 1, 3, 5, 7], calls: [...Array(7).fill(['next']), ['hasMore']] } },
    { name: 'Asking twice changes nothing', in: { root: [4, 2, 6], calls: [['hasMore'], ['hasMore'], ['next'], ['hasMore'], ['hasMore'], ['next']] } },
    { name: 'A branch to the right', in: { root: [1, null, 2, null, 3], calls: [['next'], ['hasMore'], ['next'], ['next'], ['hasMore']] } },
    { name: 'A branch to the left', in: { root: [3, 2, null, 1], calls: [['next'], ['next'], ['hasMore'], ['next'], ['hasMore']] } },
    { name: 'A left branch below a right child', in: { root: [2, null, 9, 7, null, 5], calls: [['next'], ['next'], ['next'], ['hasMore'], ['next'], ['hasMore']] } },
    { name: 'A zigzag', in: { root: [10, 1, null, null, 8, 3, null, null, 6], calls: [['next'], ['next'], ['next'], ['next'], ['next'], ['hasMore']] } },
    { name: 'Smallest and largest value', in: { root: [5, 0, 1000000000], calls: [['next'], ['next'], ['next']] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 12)) {
    let x = 0, left = n > 12 ? n : r.int(0, 9)
    const sorted = r.list(left, () => { x += r.int(1, 8); return x })
    return { root: treeFrom(sorted, r.int), calls: r.list(n, () => (left && r.chance(0.8) ? (left--, ['next']) : ['hasMore'])) }
  },
  worst(n) {
    const long = Math.min(484, n >> 3)
    return { root: treeFrom(Array.from({ length: n }, (_, i) => 3 * i), (lo, hi) => (hi > n - 1 - long ? hi : (lo + hi) >> 1)), calls: Array(n).fill(['next']) }
  },
  approaches: [{ code: { js: `
class TreeWalker {
  constructor(root) {
    this.waiting = [];               //@ begin
    this.goLeft(root);               //@ begin
  }
  next() {
    const node = this.waiting.pop(); //@ take
    this.goLeft(node.right);         //@ right
    return node.value;               //@ take
  }
  hasMore() {
    return this.waiting.length > 0;  //@ more
  }
  goLeft(node) {
    while (node) {
      this.waiting.push(node);       //@ left
      node = node.left;              //@ left
    }
  }
}
` } }],
}
