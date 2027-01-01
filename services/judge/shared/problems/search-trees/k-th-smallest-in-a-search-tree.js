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
  level: 'medium',
  call: {
    name: 'kthSmallest',
    takes: {
      root: { type: 'tree', label: 'Search tree, level by level', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 11 },
      k: { type: 'int', label: 'Rank k, counted from 1', min: 1, max: 100000 },
    },
    gives: 'int',
    valid({ root, k }) {
      const odd = misplaced(root), n = root.filter((x) => x !== null).length
      if (odd !== undefined) return `Search tree: ${odd} is in the wrong place. Smaller values belong on the left, larger ones on the right.`
      return k > n ? `Rank k: there are only ${n} values in the tree.` : undefined
    },
  },
  examples: [
    { in: { root: [30, 12, 44, 5, 21, 38, 50, null, null, 17, null, null, null, 47], k: 3 }, out: 17, why: 'In rising order the times are 5, 12, 17, 21 and so on. The third one is 17.' },
    { in: { root: [30, 12, 44, 5, 21, 38, 50, null, null, 17, null, null, null, 47], k: 6 }, out: 38, why: 'Five times are smaller than 38: the whole left part and the 30.' },
    { in: { root: [8, null, 9], k: 1 }, out: 8, why: 'Nothing hangs on the left of the root, so the root is the smallest.' },
  ],
  cases: [
    { name: 'A single node', in: { root: [7], k: 1 } },
    { name: 'The smallest of all', in: { root: [40, 20, 60, 10, 30, 50, 70], k: 1 } },
    { name: 'The largest of all', in: { root: [40, 20, 60, 10, 30, 50, 70], k: 7 } },
    { name: 'The root itself', in: { root: [40, 20, 60, 10, 30, 50, 70], k: 4 } },
    { name: 'The first one after the root', in: { root: [40, 20, 60, 10, 30, 50, 70], k: 5 } },
    { name: 'A branch to the right', in: { root: [1, null, 2, null, 3, null, 4], k: 3 } },
    { name: 'A branch to the left', in: { root: [9, 7, null, 5, null, 3], k: 2 } },
    { name: 'Numbers with one, two and ten digits', in: { root: [10, 9, 1000000000, 0], k: 2 } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 11)) {
    let x = 0
    const sorted = r.list(n, () => { x += r.int(1, 8); return x })
    return { root: treeFrom(sorted, r.int), k: r.int(1, n) }
  },
  worst: (n) => ({ root: treeFrom(Array.from({ length: n }, (_, i) => 3 * i), (lo, hi) => (hi > n - 1 - Math.min(483, Math.ceil(n / 8)) ? hi : (lo + hi) >> 1)), k: n }),
  approaches: [{ code: { js: `
function kthSmallest(root, k) {
  const waiting = [];
  let node = root;
  while (true) {
    while (node) {
      waiting.push(node);             //@ down
      node = node.left;               //@ down
    }
    node = waiting.pop();             //@ take
    k--;                              //@ take
    if (k === 0) return node.value;   //@ found
    node = node.right;                //@ right
  }
}
` } }],
}
