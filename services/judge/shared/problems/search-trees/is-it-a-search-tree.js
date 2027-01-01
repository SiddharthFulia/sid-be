// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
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
  sections: ['binary-trees'],
  call: {
    name: 'isSearchTree',
    takes: { root: { type: 'tree', label: 'Tree, level by level', min: -1000000000, max: 1000000000, least: 0, upTo: 100000, most: 11 } },
    gives: 'bool',
  },
  examples: [
    { in: { root: [12, 7, 18, 3, 15, null, 21] }, out: false, why: 'The 15 is larger than its parent 7, which is fine. But it hangs in the left part of 12, where everything has to be smaller than 12.' },
    { in: { root: [5, -2, 9, null, 3, 7] }, out: true, why: 'Left of 5 are −2 and 3, right of it 9 and 7. The rule holds below −2 and 9 as well.' },
    { in: { root: [8, 5, null, 6] }, out: false, why: 'The 6 is smaller than 8, but it hangs on the left of 5.' },
    { in: { root: [4, null, 4] }, out: false, why: 'The right child has to be larger. An equal value is not.' },
  ],
  cases: [
    { name: 'No nodes', in: { root: [] } },
    { name: 'One node', in: { root: [0] } },
    { name: 'Left child is equal', in: { root: [2, 2] } },
    { name: 'Equal to a node two levels up', in: { root: [20, 11, 32, null, null, 20, 40] } },
    { name: 'Too large, three levels down', in: { root: [30, 10, null, null, 20, null, 31] } },
    { name: 'Wrong way round below the root', in: { root: [9, 6, 12, 7, 3] } },
    { name: 'All values below zero', in: { root: [-5, -8, -1] } },
    { name: 'Wrong only at the lowest level', in: { root: [16, 8, 24, 4, 12, 20, 28, 2, 6, 10, 11] } },
    { name: 'Smallest and largest value', in: { root: [0, -1000000000, 1000000000] } },
    { name: '500 levels', in: { root: Array.from({ length: 999 }, (_, i) => (i % 2 ? null : i / 2 + 1)) } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(0, 9)) {
    let x = -8
    const root = treeFrom(r.list(n, () => { x += r.int(1, 5); return x }), r.int), full = root.map((_, i) => i).filter((i) => root[i] !== null)
    if (n > 1 && r.chance(0.5)) {
      const [a, b] = [r.pick(full), r.pick(full)]
      if (r.chance(0.5)) root[a] = root[b]
      else [root[a], root[b]] = [root[b], root[a]]
    }
    return { root }
  },
  worst: (n) => ({ root: treeFrom(Array.from({ length: n }, (_, i) => i), (lo, hi) => (lo < 480 ? lo : (lo + hi) >> 1)) }),
  approaches: [{ code: { js: `
function isSearchTree(root) {
  const waiting = [];                                   //@ begin
  let node = root, before = null;                       //@ begin
  while (node || waiting.length > 0) {
    while (node) {
      waiting.push(node);                               //@ down
      node = node.left;                                 //@ down
    }
    node = waiting.pop();                               //@ read
    if (before !== null && node.value <= before) {      //@ read
      return false;                                     //@ bad
    }
    before = node.value;                                //@ read
    node = node.right;
  }
  return true;                                          //@ done
}
` } }],
}
