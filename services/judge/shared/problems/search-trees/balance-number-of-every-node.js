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
  level: 'easy',
  sections: ['binary-trees'],
  call: {
    name: 'leanOfEachNode',
    takes: { root: { type: 'tree', label: 'Tree, level by level', min: 0, max: 1000, least: 0, upTo: 50000, most: 11 } },
    gives: 'tree',
  },
  examples: [
    { in: { root: [50, 20, 70, 10, 40, null, 90, null, null, 30, null, null, null, null, 35] }, out: [2, -2, -1, 0, 2, null, 0, null, null, -1, null, null, null, null, 0], why: 'From 50 it goes 4 levels down on the left, to the 35, and 2 on the right: 4 - 2 = 2. At 20 it is 1 level against 3, which makes -2.' },
    { in: { root: [6, 4, 8, 3, 5, 7, 9] }, out: [0, 0, 0, 0, 0, 0, 0], why: 'Both sides are equally deep everywhere.' },
    { in: { root: [4, null, 7, null, 9] }, out: [-2, null, -1, null, 0], why: 'Nothing hangs on the left, so only the right side counts, with a minus sign.' },
  ],
  cases: [
    { name: 'Empty tree', in: { root: [] } },
    { name: 'One chamber', in: { root: [7] } },
    { name: 'Only a left passage', in: { root: [2, 1] } },
    { name: 'All to the left', in: { root: [5, 4, null, 3, null, 2, null, 1] } },
    { name: 'More chambers, but not deeper', in: { root: [5, 3, 8, 2, 4, 7] } },
    { name: 'A short and a long way on one side', in: { root: [9, 4, 12, 2, 6, null, null, null, null, 5, null, null, 5] } },
    { name: 'The root is even, the nodes below lean', in: { root: [50, 20, 80, 10, null, null, 90] } },
    { name: 'Equal numbers', in: { root: [0, 1000, 1000, 0, null, 0, 0] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(0, 11)) {
    return { root: treeFrom(r.list(n, () => r.int(1, 99)), r.int) }
  },
  worst(n) {
    const long = Math.min(484, n >> 3)
    return { root: treeFrom(Array.from({ length: n }, (_, i) => i % 1000), (lo, hi) => (hi > n - 1 - long ? hi : (lo + hi) >> 1)) }
  },
  approaches: [{ code: { js: `
function leanOfEachNode(root) {
  const nodes = [null], left = [0], right = [0];
  if (root) nodes.push(root);
  for (let i = 1; i < nodes.length; i++) {
    const node = nodes[i];
    left.push(node.left ? nodes.push(node.left) - 1 : 0);     //@ list
    right.push(node.right ? nodes.push(node.right) - 1 : 0);   //@ list
  }
  const deep = new Array(nodes.length).fill(0);
  for (let i = nodes.length - 1; i > 0; i--) {
    const a = deep[left[i]], b = deep[right[i]];   //@ back
    nodes[i].value = a - b;                      //@ sign
    deep[i] = 1 + Math.max(a, b);                //@ sign
  }
  return root;                                   //@ done
}
` } }],
}
