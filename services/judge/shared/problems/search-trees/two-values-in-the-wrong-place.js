// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const kidsOf = (cells) => {
  const kids = cells.map(() => [null, null])
  let at = 1
  cells.forEach((v, i) => { if (v !== null) for (let side = 0; side < 2; side++, at++) if (at < cells.length && cells[at] !== null) kids[i][side] = at })
  return kids
}
const orderOf = (cells) => {
  const kids = kidsOf(cells), order = [], open = []
  let node = cells.length ? 0 : null
  while (node !== null || open.length) {
    while (node !== null) { open.push(node); node = kids[node][0] }
    node = open.pop()
    order.push(node)
    node = kids[node][1]
  }
  return order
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
const swapped = (cells, x, y) => cells.map((v) => (v === x ? y : v === y ? x : v))
export default {
  level: 'hard',
  sections: ['binary-trees'],
  call: {
    name: 'repairTree',
    takes: { root: { type: 'tree', label: 'Tree with two swapped values', min: 0, max: 1000000000, least: 2, upTo: 50000, most: 11 } },
    gives: 'tree',
    valid({ root }) {
      const order = orderOf(root).map((i) => root[i]), sorted = [...order].sort((a, b) => a - b)
      if (sorted.some((x, i) => i && x === sorted[i - 1])) return 'Tree: every number may occur only once.'
      const wrong = order.filter((x, i) => x !== sorted[i]).length
      return wrong === 2 ? undefined : wrong ? `Tree: exactly two numbers may be in the wrong place, here it is ${wrong}.` : 'Tree: this is a search tree already. Swap two of its numbers.'
    },
  },
  examples: [
    { in: { root: [30, 12, 50, 5, 55, 40, 60, null, null, null, null, null, null, 18] }, out: [30, 12, 50, 5, 18, 40, 60, null, null, null, null, null, null, 55], why: 'The 55 hangs in the left part of 30 and the 18 in the right one. Each of them looks right next to its own parent.' },
    { in: { root: [8, 4, 12, 2, 9, null, 15, null, null, 6] }, out: [9, 4, 12, 2, 8, null, 15, null, null, 6], why: 'From left to right you read 2, 4, 6, 9, 8, 12, 15. The two that were swapped stand side by side in this order.' },
    { in: { root: [1, 2] }, out: [2, 1], why: 'With two nodes only one order is possible: the 1 belongs on the left.' },
  ],
  cases: [
    { name: 'Two nodes, right child', in: { root: [7, null, 3] } },
    { name: 'Root and left child', in: { root: [20, 40, 60, 10, 30, 50, 70] } },
    { name: 'Smallest and largest', in: { root: [40, 20, 60, 70, 30, 50, 10] } },
    { name: 'Two neighbours at the end', in: { root: [40, 20, 70, 10, 30, 50, 60] } },
    { name: 'Two neighbours at the beginning', in: { root: [40, 10, 60, 20, 30, 50, 70] } },
    { name: 'A branch to the right', in: { root: [1, null, 4, null, 3, null, 2, null, 5] } },
    { name: 'A branch to the left', in: { root: [9, 3, null, 5, null, 7, null, 1] } },
    { name: 'One value between the two', in: { root: [40, 20, 60, 10, 50, 30, 70] } },
    { name: 'Smallest and largest number', in: { root: [1000000000, 0, 5] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(2, 11)) {
    let x = 0
    const sorted = r.list(n, () => { x += r.int(1, 8); return x }), [a, b] = r.shuffle([...sorted])
    return { root: swapped(treeFrom(sorted, r.int), a, b) }
  },
  worst(n) {
    const long = Math.min(484, n >> 3)
    return { root: swapped(treeFrom(Array.from({ length: n }, (_, i) => 3 * i), (lo, hi) => (hi > n - 1 - long ? hi : (lo + hi) >> 1)), 0, 3 * (n - 1)) }
  },
  approaches: [{ code: { js: `
function repairTree(root) {
  let node = root, before = null, first = null, second = null;
  while (node) {
    if (node.left) {
      let end = node.left;                                     //@ lend
      while (end.right && end.right !== node) end = end.right; //@ lend
      if (!end.right) {
        end.right = node;                                      //@ lend
        node = node.left;                                      //@ lend
        continue;
      }
      end.right = null;                                        //@ back
    }
    if (before && before.value > node.value) {                 //@ free
      if (!first) first = before;                              //@ fall first
      second = node;                                           //@ fall
    }
    before = node;                                             //@ free
    node = node.right;                                         //@ back free
  }
  [first.value, second.value] = [second.value, first.value];   //@ swap
  return root;
}
` } }],
}
