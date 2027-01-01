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
  level: 'easy',
  sections: ['binary-search', 'binary-trees'],
  call: {
    name: 'contains',
    takes: {
      root: { type: 'tree', label: 'Search tree, level by level', min: -1000000000, max: 1000000000, least: 0, upTo: 100000, most: 12 },
      target: { type: 'int', label: 'Number to find', min: -1000000000, max: 1000000000 },
    },
    gives: 'bool',
    valid({ root }) {
      const kids = kidsOf(root), waiting = [[0, -Infinity, Infinity]]
      if (!root.length) return undefined
      for (const [i, low, high] of waiting) {
        if (root[i] <= low || root[i] >= high) return `Search tree: ${root[i]} is in the wrong place. Smaller values belong on the left, larger ones on the right.`
        const [l, r] = kids[i]
        if (l !== null) waiting.push([l, low, root[i]])
        if (r !== null) waiting.push([r, root[i], high])
      }
      return undefined
    },
  },
  examples: [
    { in: { root: [20, 9, 31, 4, 15, 26, 40, null, null, 12, 17], target: 26 }, out: true, why: 'The way goes from 20 to the right and from 31 to the left. There it is.' },
    { in: { root: [20, 9, 31, 4, 15, 26, 40, null, null, 12, 17], target: 13 }, out: false, why: 'The only place where 13 could hang is on the right of 12, and that place is empty.' },
    { in: { root: [6], target: 6 }, out: true, why: 'One node without children, and it holds the number.' },
    { in: { root: [], target: 3 }, out: false, why: 'An empty tree holds nothing.' },
  ],
  cases: [
    { name: 'The root itself', in: { root: [20, 9, 31], target: 20 } },
    { name: 'Smallest value, far left', in: { root: [20, 9, 31, 4, 15], target: 4 } },
    { name: 'Smaller than all', in: { root: [20, 9, 31, 4, 15], target: 1 } },
    { name: 'Larger than all', in: { root: [20, 9, 31, 4, 15], target: 99 } },
    { name: 'At the end of a zigzag', in: { root: [10, null, 90, 20, null, null, 80, 30], target: 30 } },
    { name: 'Negative numbers', in: { root: [-5, -9, 0, null, -7], target: -7 } },
    { name: 'Zero, right beside the root value', in: { root: [1, 0, 2], target: 0 } },
    { name: 'Smallest and largest number', in: { root: [0, -1000000000, 1000000000], target: 1000000000 } },
    { name: '500 levels', in: { root: Array.from({ length: 999 }, (_, i) => (i % 2 ? null : i / 2 + 1)), target: 500 } },
    { name: 'The smallest number there can be', in: { root: [0, -1000000000], target: -1000000000 } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(0, 11)) {
    let x = -10
    const sorted = r.list(n, () => { x += r.int(1, 6); return x })
    return { root: treeFrom(sorted, r.int), target: n && r.chance(0.55) ? r.pick(sorted) : r.int(-10, Math.max(10, x) + 3) }
  },
  worst: (n) => ({ root: treeFrom(Array.from({ length: n }, (_, i) => i), (lo, hi) => (lo < 480 ? lo : (lo + hi) >> 1)), target: n }),
  approaches: [{ code: { js: `
function contains(root, target) {
  let node = root;                                      //@ begin
  while (node) {
    if (node.value === target) return true;             //@ found
    if (target < node.value) {                          //@ left
      node = node.left;                                 //@ left
    } else {
      node = node.right;                                //@ right
    }
  }
  return false;                                         //@ missing
}
` } }],
}
