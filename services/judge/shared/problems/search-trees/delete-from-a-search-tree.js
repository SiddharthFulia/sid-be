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
  sections: ['binary-trees'],
  call: {
    name: 'removeValue',
    takes: {
      root: { type: 'tree', label: 'Search tree, level by level', min: -1000000000, max: 1000000000, least: 0, upTo: 50000, most: 11 },
      value: { type: 'int', label: 'Number to take out', min: -1000000000, max: 1000000000 },
    },
    gives: 'tree',
    valid({ root }) {
      const odd = misplaced(root)
      return odd === undefined ? undefined : `Search tree: ${odd} does not fit where it stands. Smaller values belong on the left, larger ones on the right.`
    },
  },
  same(got, want, { root, value }) {
    const cells = got ?? [], rest = (list) => list.filter((x) => x !== null).sort((a, b) => a - b), wanted = rest(root).filter((x) => x !== value), found = rest(cells)
    return misplaced(cells) === undefined && found.length === wanted.length && found.every((x, i) => x === wanted[i])
  },
  examples: [
    { in: { root: [40, 18, 62, 10, 27, null, 70, null, null, 22, 33, null, null, null, 24], value: 18 }, out: [40, 22, 62, 10, 27, null, 70, null, null, 24, 33], why: 'Below the 18 hang two branches. The 22 can take its place: it is larger than the 10 and smaller than the 24, 27 and 33.' },
    { in: { root: [6, 3, 9, null, 5], value: 3 }, out: [6, 5, 9], why: 'Only one branch hangs below the 3. It moves up as it is.' },
    { in: { root: [6, 3, 9], value: 9 }, out: [6, 3], why: 'The 9 is a leaf. Nothing hangs below it, so it can be cut off.' },
    { in: { root: [6, 3, 9], value: 4 }, out: [6, 3, 9], why: 'The 4 is not in the tree. All numbers stay.' },
  ],
  cases: [
    { name: 'An empty tree', in: { root: [], value: 1 } },
    { name: 'The only node', in: { root: [5], value: 5 } },
    { name: 'The root with two branches', in: { root: [4, 2, 6, 1, 3, 5, 7], value: 4 } },
    { name: 'The root with one branch', in: { root: [40, null, 60, 50, 70], value: 40 } },
    { name: 'The next larger number is the child', in: { root: [4, 2, 6, 1, 3, null, 7], value: 4 } },
    { name: 'The next larger number has a branch', in: { root: [4, 2, 9, null, null, 5, null, null, 7, 6, 8], value: 4 } },
    { name: 'The next smaller number has a branch', in: { root: [5, 4, 6, 1, null, null, 7, null, 2], value: 5 } },
    { name: 'Not there, larger than all', in: { root: [40, 20, 60], value: 99 } },
    { name: 'Smallest and largest number', in: { root: [0, -1000000000, 1000000000], value: -1000000000 } },
    { name: 'The largest number, a leaf', in: { root: [5, null, 1000000000], value: 1000000000 } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(0, 9)) {
    let x = -4
    const sorted = r.list(n, () => { x += r.int(1, 4); return x })
    return { root: treeFrom(sorted, r.int), value: n && r.chance(0.85) ? r.pick(sorted) : r.int(-6, 40) }
  },
  worst(n) {
    const long = Math.min(484, Math.ceil(n / 8))
    return { root: treeFrom(Array.from({ length: n }, (_, i) => 2 * i), (lo, hi) => (hi >= n - long ? hi : (lo + hi) >> 1)), value: 2 * ((n - long - 1) >> 1) }
  },
  approaches: [{ code: { js: `
function removeValue(root, value) {
  if (!root) return null;                             //@ missing
  if (value < root.value) {
    root.left = removeValue(root.left, value);        //@ left
  } else if (value > root.value) {
    root.right = removeValue(root.right, value);      //@ right
  } else if (!root.left) {
    return root.right;                                //@ only-right
  } else if (!root.right) {
    return root.left;                                 //@ only-left
  } else {                                            //@ two
    let heir = root.right;                            //@ heir
    while (heir.left) heir = heir.left;               //@ heir
    root.value = heir.value;                          //@ replace
    root.right = removeValue(root.right, heir.value); //@ again
  }
  return root;                                        //@ back
}
` } }],
}
