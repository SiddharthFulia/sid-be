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
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['binary-trees'],
  call: {
    name: 'turnRight',
    takes: {
      root: { type: 'tree', label: 'Search tree, level by level', min: -1000000000, max: 1000000000, least: 1, upTo: 30000, most: 10 },
      value: { type: 'int', label: 'Value of the node', min: -1000000000, max: 1000000000 },
    },
    gives: 'tree',
    valid({ root, value }) {
      if (!root.includes(value)) return `Value of the node: ${value} is not in the tree.`
      const kids = kidsOf(root), waiting = [[0, -Infinity, Infinity]]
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
    { in: { root: [40, 20, 50, 10, 30, null, null, 5, 15], value: 20 }, out: [40, 10, 50, 5, 20, null, null, null, null, 15, 30], why: '10 comes up and now hangs below 40. 20 goes down to its right. 15 lies between the two, so it changes from 10 to 20.' },
    { in: { root: [8, 6, null, 2], value: 8 }, out: [6, 2, 8], why: 'Turned at the root, so the tree has a new root. The chain of three levels becomes a tree with two.' },
    { in: { root: [7, 4, 9], value: 9 }, out: [7, 4, 9], why: '9 has no left child that could come up.' },
  ],
  cases: [
    { name: 'One node', in: { root: [1], value: 1 } },
    { name: 'Nothing in the middle', in: { root: [8, 4, 9, 2], value: 8 } },
    { name: 'Only a middle part', in: { root: [8, 4, null, null, 6], value: 8 } },
    { name: 'Right child of its parent', in: { root: [10, 5, 40, null, null, 20, 50, 15, 30], value: 40 } },
    { name: 'A right part, but nothing on the left', in: { root: [1, null, 5, 3, 7], value: 1 } },
    { name: 'Two levels below the root', in: { root: [80, 40, 90, 20, 60, null, null, null, null, 50, 70, 45, 55], value: 60 } },
    { name: 'A deep part in the middle', in: { root: [90, 10, 95, null, 80, null, null, 20, null, null, 70, 30], value: 90 } },
    { name: 'Zero and the largest numbers', in: { root: [0, -1000000000, 1000000000, null, -1], value: 0 } },
    { name: '500 levels', in: { root: range(0, 998).map((i) => (i === 0 ? 500 : i % 2 ? 500 - (i + 1) / 2 : null)), value: 2 } },
    { name: 'The smallest number, a leaf', in: { root: [0, -1000000000, 1000000000], value: -1000000000 } },
    { name: 'The root is the largest number', in: { root: [1000000000, 5], value: 1000000000 } },
  ],
  large: [1000, 30000],
  random(r, n = r.int(1, 9)) {
    let x = -10
    const root = treeFrom(r.list(n, () => { x += r.int(1, 6); return x }), r.int), kids = kidsOf(root), nodes = range(0, root.length).filter((i) => root[i] !== null), fit = nodes.filter((i) => kids[i][0] !== null)
    return { root, value: root[r.pick(fit.length && r.chance(0.8) ? fit : nodes)] }
  },
  worst(n) {
    const root = treeFrom(range(0, n), (lo, hi) => (lo < 480 && lo < n - 9 ? lo : (lo + hi + 1) >> 1)), kids = kidsOf(root)
    return { root, value: root[kids.findIndex((k) => k[0] !== null)] }
  },
  approaches: [{ code: { js: `
function turnRight(root, value) {
  let parent = null, node = root;
  while (node.value !== value) {
    parent = node;                                      //@ walk
    node = value < node.value ? node.left : node.right; //@ walk
  }
  if (!node.left) return root;                          //@ stay
  const top = node.left;                                //@ top
  node.left = top.right;                                //@ middle
  top.right = node;                                     //@ under
  if (!parent) return top;                              //@ root
  if (value < parent.value) parent.left = top;          //@ parent-left
  else parent.right = top;                              //@ parent-right
  return root;                                          //@ done
}
` } }],
}
