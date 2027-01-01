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
    name: 'keepRange',
    takes: {
      root: { type: 'tree', label: 'Search tree, level by level', min: 0, max: 1000000000, least: 0, upTo: 50000, most: 11 },
      first: { type: 'int', label: 'First number that stays', min: 0, max: 1000000000 },
      last: { type: 'int', label: 'Last number that stays', min: 0, max: 1000000000 },
    },
    gives: 'tree',
    valid({ root, first, last }) {
      const odd = misplaced(root)
      if (odd !== undefined) return `Search tree: ${odd} is in the wrong place. Smaller values belong on the left, larger ones on the right.`
      return first > last ? 'The first number must not be larger than the last one.' : undefined
    },
  },
  examples: [
    { in: { root: [60, 30, 90, 10, 50, 75, null, null, null, 35, 55, null, 84, null, 41], first: 38, last: 80 }, out: [60, 50, 75, 41, 55], why: '30 goes, but 41, 50 and 55 below it stay. 35 goes as well, and 41 moves up below 50. On the right 75 takes the place of 90.' },
    { in: { root: [20, 8, null, 5, 12], first: 1, last: 6 }, out: [5], why: 'The root is too large, and so is the 8 that would move up next. Only the 5 stays and is the new root.' },
    { in: { root: [4, 2, 6], first: 7, last: 9 }, out: [], why: 'None of the pictures belongs to the journey.' },
  ],
  cases: [
    { name: 'Empty tree', in: { root: [], first: 1, last: 2 } },
    { name: 'Everything stays', in: { root: [5, 3, 8, 1, 4], first: 1, last: 8 } },
    { name: 'Only one number is wanted', in: { root: [40, 20, 60, 10, 30, 50, 70], first: 30, last: 30 } },
    { name: 'The root goes, all on its right stay', in: { root: [40, 20, 60, 10, 30, 50, 70], first: 41, last: 99 } },
    { name: 'The new root goes too', in: { root: [40, 20, 80, 10, 30, 60, 90, null, null, null, null, 50, 70], first: 65, last: 75 } },
    { name: 'A gap between two numbers', in: { root: [40, 20, 60], first: 41, last: 59 } },
    { name: 'A branch that jumps from side to side', in: { root: [90, 10, null, null, 80, 20, null, null, 70, 30, null, null, 60, 40], first: 35, last: 65 } },
    { name: 'Smallest and largest number', in: { root: [500, 0, 1000000000], first: 0, last: 999999999 } },
    { name: 'Too small ones deep in the left side', in: { root: [70, 60, 80, 30, 65, null, null, 10, 40, null, null, null, 20], first: 25, last: 100 } },
    { name: 'Two too large ones, one below the other', in: { root: [20, 10, 90, null, null, 80, null, 30], first: 5, last: 50 } },
    { name: 'Only 0 may stay', in: { root: [4, 0, 6], first: 0, last: 0 } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(0, 11)) {
    let x = r.int(0, 5)
    const sorted = r.list(n, () => { x += r.int(1, 9); return x }), [a, b] = [r.int(0, x + 2), r.int(0, x + 2)]
    return { root: treeFrom(sorted, r.int), first: Math.min(a, b), last: Math.max(a, b) }
  },
  worst(n) {
    const long = Math.min(484, n >> 3)
    return { root: treeFrom(Array.from({ length: n }, (_, i) => 3 * i), (lo, hi) => (hi > n - 1 - long ? hi : (lo + hi) >> 1)), first: 3 * (n >> 1), last: 3 * n }
  },
  approaches: [{ code: { js: `
function keepRange(root, first, last) {
  while (root && (root.value < first || root.value > last)) {   //@ root
    root = root.value < first ? root.right : root.left;   //@ root
  }
  for (let node = root; node; node = node.left) {   //@ low
    while (node.left && node.left.value < first) {
      node.left = node.left.right;               //@ offLow
    }
  }
  for (let node = root; node; node = node.right) {   //@ high
    while (node.right && node.right.value > last) {
      node.right = node.right.left;              //@ offHigh
    }
  }
  return root;                                   //@ done
}
` } }],
}
