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
export default {
  level: 'medium',
  call: {
    name: 'insertValue',
    takes: {
      root: { type: 'tree', label: 'Search tree, level by level', min: -1000000000, max: 1000000000, least: 0, upTo: 30000, most: 10 },
      value: { type: 'int', label: 'New number', min: -1000000000, max: 1000000000 },
    },
    gives: 'tree',
    valid({ root, value }) {
      if (root.includes(value)) return `New number: ${value} is in the tree already.`
      const kids = kidsOf(root), waiting = root.length ? [[0, -Infinity, Infinity]] : []
      for (const [i, low, high] of waiting) {
        if (root[i] <= low || root[i] >= high) return `Search tree: ${root[i]} does not fit where it stands. Smaller values belong on the left, larger ones on the right.`
        const [l, r] = kids[i]
        if (l !== null) waiting.push([l, low, root[i]])
        if (r !== null) waiting.push([r, root[i], high])
      }
      return undefined
    },
  },
  examples: [
    { in: { root: [14, 6, 22, 3, 9, null, 30], value: 11 }, out: [14, 6, 22, 3, 9, null, 30, null, null, null, 11], why: '11 is smaller than 14, larger than 6 and larger than 9. The free place left of 22 would be wrong, because everything there is larger than 14.' },
    { in: { root: [5, 2], value: 8 }, out: [5, 2, 8], why: '8 is larger than 5, and the right side of the root is free.' },
    { in: { root: [], value: 7 }, out: [7], why: 'The tree was empty. Now it is this one node.' },
  ],
  cases: [
    { name: 'One node, new one on the left', in: { root: [5], value: 1 } },
    { name: 'Smaller than all', in: { root: [40, 20, 60, 10, 30], value: 2 } },
    { name: 'Larger than all', in: { root: [40, 20, 60, 10, 30], value: 99 } },
    { name: 'Between a node and its child', in: { root: [40, 20, 60, 10, 30], value: 35 } },
    { name: 'Just below the root value', in: { root: [40, 20, 60, 10, 30, 50, 70], value: 39 } },
    { name: 'Just above the root value', in: { root: [40, 20, 60, 10, 30, 50, 70], value: 41 } },
    { name: 'At the end of a zigzag', in: { root: [10, null, 90, 20, null, null, 80, 30], value: 25 } },
    { name: 'Zero between negative and positive', in: { root: [-3, -8, 4], value: 0 } },
    { name: 'Smallest and largest number', in: { root: [0, -1000000000], value: 1000000000 } },
    { name: '500 levels', in: { root: Array.from({ length: 999 }, (_, i) => (i % 2 ? null : i / 2 + 1)), value: 501 } },
    { name: 'An empty tree and the smallest number', in: { root: [], value: -1000000000 } },
    { name: 'The root is the largest number', in: { root: [1000000000], value: 5 } },
  ],
  large: [1000, 30000],
  random(r, n = r.int(0, 9)) {
    let x = -10
    const sorted = r.list(n + 1, () => { x += r.int(1, 6); return x }), [value] = sorted.splice(r.int(0, n), 1)
    return { root: treeFrom(sorted, r.int), value }
  },
  worst: (n) => ({ root: treeFrom(Array.from({ length: n }, (_, i) => i), (lo, hi) => (lo < 480 ? lo : (lo + hi) >> 1)), value: n }),
  approaches: [{ code: { js: `
function insertValue(root, value) {
  if (!root) return new TreeNode(value);                //@ empty
  let node = root;                                      //@ begin
  while (true) {
    if (value < node.value) {
      if (!node.left) {                                 //@ free-left
        node.left = new TreeNode(value);                //@ hang-left
        return root;                                    //@ done-left
      }
      node = node.left;                                 //@ left
    } else {
      if (!node.right) {                                //@ free-right
        node.right = new TreeNode(value);               //@ hang-right
        return root;                                    //@ done-right
      }
      node = node.right;                                //@ right
    }
  }
}
` } }],
}
