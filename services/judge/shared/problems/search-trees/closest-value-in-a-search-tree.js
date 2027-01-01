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
  sections: ['binary-search'],
  call: {
    name: 'nearestValue',
    takes: {
      root: { type: 'tree', label: 'Search tree, level by level', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 11 },
      wanted: { type: 'int', label: 'Wanted value', min: 0, max: 1000000000 },
    },
    gives: 'int',
    valid({ root }) {
      const odd = misplaced(root)
      return odd === undefined ? undefined : `Search tree: ${odd} is in the wrong place. Smaller values belong on the left, larger ones on the right.`
    },
  },
  examples: [
    { in: { root: [50, 20, 80, 8, 38, 65, 94, null, null, 29, 44, 58], wanted: 36 }, out: 38, why: '38 is only 2 away. The next ones are 29 with 7 and 44 with 8.' },
    { in: { root: [50, 20, 80, 8, 38, 65, 94, null, null, 29, 44, 58], wanted: 47 }, out: 44, why: '44 and 50 are both 3 away. In a tie the smaller one counts.' },
    { in: { root: [12, 5, 30], wanted: 100 }, out: 30, why: 'All values are smaller than 100, so the largest is the nearest.' },
  ],
  cases: [
    { name: 'One resistor', in: { root: [7], wanted: 1000 } },
    { name: 'The wanted value is there', in: { root: [40, 20, 60, 10, 30, 50, 70], wanted: 30 } },
    { name: 'Smaller than all', in: { root: [40, 20, 60, 10, 30, 50, 70], wanted: 0 } },
    { name: 'The root is nearest, the way goes on', in: { root: [50, 10, 90, null, 20, null, null, null, 30], wanted: 48 } },
    { name: 'A tie, the larger one comes first', in: { root: [40, 20, 60], wanted: 30 } },
    { name: 'A tie, the smaller one comes first', in: { root: [20, null, 40], wanted: 30 } },
    { name: 'The way first leads away from it', in: { root: [100, 10, null, null, 95, 60], wanted: 80 } },
    { name: 'Smallest and largest value', in: { root: [1000000000, 0], wanted: 500000000 } },
    { name: 'A branch to the left', in: { root: [90, 70, null, 55, null, 31, null, 4], wanted: 40 } },
    { name: 'Far above all', in: { root: [7, 3], wanted: 1000000000 } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 11)) {
    const most = n > 100 ? 9000 : 12
    let x = r.int(0, 9)
    const sorted = r.list(n, () => { x += r.int(1, most); return x })
    return { root: treeFrom(sorted, r.int), wanted: r.int(0, x + 5) }
  },
  worst(n) {
    const long = Math.min(483, n >> 3)
    return { root: treeFrom(Array.from({ length: n }, (_, i) => 5 * i), (lo, hi) => (hi > n - 1 - long ? hi : (lo + hi) >> 1)), wanted: 7 }
  },
  approaches: [{ code: { js: `
function nearestValue(root, wanted) {
  let best = root.value;                         //@ start
  let node = root;                               //@ start
  while (node) {
    const gap = Math.abs(node.value - wanted), least = Math.abs(best - wanted);
    if (gap < least || (gap === least && node.value < best)) {
      best = node.value;                         //@ better
    }
    if (node.value === wanted) break;            //@ exact
    node = wanted < node.value ? node.left : node.right;   //@ down
  }
  return best;                                   //@ done
}
` } }],
}
