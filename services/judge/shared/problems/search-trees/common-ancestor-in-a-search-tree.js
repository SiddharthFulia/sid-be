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
  sections: ['tree-techniques'],
  call: {
    name: 'lastSharedHut',
    takes: {
      root: { type: 'tree', label: 'Search tree, level by level', min: 0, max: 1000000000, least: 2, upTo: 100000, most: 11 },
      a: { type: 'int', label: 'Hut of the first hiker, a', min: 0, max: 1000000000 },
      b: { type: 'int', label: 'Hut of the second hiker, b', min: 0, max: 1000000000 },
    },
    gives: 'int',
    valid({ root, a, b }) {
      const odd = misplaced(root)
      if (odd !== undefined) return `Search tree: hut ${odd} is in the wrong place. Smaller numbers belong on the left, larger ones on the right.`
      const missing = [a, b].find((x) => !root.includes(x))
      if (missing !== undefined) return `There is no hut ${missing} in the tree.`
      return a === b ? 'The two hikers need different huts.' : undefined
    },
  },
  examples: [
    { in: { root: [50, 20, 70, 10, 36, 60, 90, null, null, 28, 44], a: 44, b: 28 }, out: 36, why: 'Both come past 50, 20 and 36. There the way to 28 goes left and the way to 44 goes right.' },
    { in: { root: [50, 20, 70, 10, 36, 60, 90, null, null, 28, 44], a: 20, b: 44 }, out: 20, why: 'The first hiker has arrived at 20. The second one has to pass it, so 20 is the last hut they share.' },
    { in: { root: [50, 20, 70, 10, 36, 60, 90, null, null, 28, 44], a: 10, b: 60 }, out: 50, why: 'One goes left and the other right as soon as they start.' },
  ],
  cases: [
    { name: 'Two nodes', in: { root: [5, 3], a: 3, b: 5 } },
    { name: 'One hut right below the other', in: { root: [40, 20, 60, 10, 30, 50, 70], a: 70, b: 60 } },
    { name: 'The top hut is a goal', in: { root: [40, 20, 60, 10, 30, 50, 70], a: 40, b: 30 } },
    { name: 'Two neighbours in the order', in: { root: [40, 20, 60, 10, 30, 50, 70], a: 50, b: 40 } },
    { name: 'Smallest and largest', in: { root: [40, 20, 60, 10, 30, 50, 70], a: 70, b: 10 } },
    { name: 'A branch to the right', in: { root: [1, null, 2, null, 3, null, 4], a: 4, b: 2 } },
    { name: 'They part far down', in: { root: [90, 10, null, null, 80, 20, null, null, 70, 60, 75], a: 60, b: 75 } },
    { name: 'Smallest and largest number', in: { root: [7, 0, 1000000000], a: 1000000000, b: 0 } },
    { name: 'Hut 0 and the highest hut', in: { root: [5, 0, 1000000000], a: 0, b: 1000000000 } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(2, 11)) {
    let x = 0
    const sorted = r.list(n, () => { x += r.int(1, 8); return x }), [a, b] = r.shuffle([...sorted])
    return { root: treeFrom(sorted, r.int), a, b }
  },
  worst(n) {
    const long = Math.min(483, n >> 3)
    return { root: treeFrom(Array.from({ length: n }, (_, i) => 3 * i), (lo, hi) => (hi > n - 1 - long ? hi : (lo + hi) >> 1)), a: 0, b: 3 }
  },
  approaches: [{ code: { js: `
function lastSharedHut(root, a, b) {
  let node = root;                         //@ begin
  while (true) {
    if (a < node.value && b < node.value) {
      node = node.left;                    //@ left
    } else if (a > node.value && b > node.value) {
      node = node.right;                   //@ right
    } else {
      return node.value;                   //@ part
    }
  }
}
` } }],
}
