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
  level: 'hard',
  sections: ['binary-trees'],
  call: {
    name: 'largestBranch',
    takes: { root: { type: 'tree', label: 'Tree, level by level', min: 0, max: 1000000000, least: 0, upTo: 100000, most: 11 } },
    gives: 'int',
  },
  examples: [
    { in: { root: [50, 20, 70, 10, 40, 60, null, null, null, 30, 45, null, null, 15, 35] }, out: 5, why: '15 hangs on the right of 20, though it is smaller. That spoils the branches of 20 and of 50. The branch of 40 is in order: 40, 30, 45, 15 and 35.' },
    { in: { root: [5, 3, 8, 1, 4, null, 9] }, out: 6, why: 'The whole tree is in order.' },
    { in: { root: [7, 7, 7] }, out: 1, why: 'Equal numbers are not in order. Only the single leaves are left.' },
  ],
  cases: [
    { name: 'Empty tree', in: { root: [] } },
    { name: 'One node', in: { root: [0] } },
    { name: 'Both children on the wrong side', in: { root: [5, 9, 1] } },
    { name: 'Fault deep on the right of the root', in: { root: [40, 20, 60, 10, 30, 50, 70, null, null, null, null, 35] } },
    { name: 'Fault deep on the left of the root', in: { root: [40, 20, 60, 10, 30, null, null, null, null, null, 45] } },
    { name: 'An equal number far below', in: { root: [30, 10, 40, null, 20, null, null, null, 30] } },
    { name: 'An equal number right below', in: { root: [20, 10, 30, null, null, 30] } },
    { name: 'Only the root is wrong', in: { root: [90, 20, 60, 10, 30, 50, 70, null, null, null, null, null, null, 65] } },
    { name: 'Smallest and largest number', in: { root: [500, 0, 1000000000] } },
    { name: 'A thin branch, right in the middle', in: { root: [1, 9, null, 5, null, 7, null, 6, null, 4] } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(0, 11)) {
    let x = 0
    const values = r.list(n, () => { x += r.int(1, n > 100 ? 9000 : 9); return x })
    for (let k = n > 100 ? n >> 7 : r.int(0, 2); k > 0 && n > 1; k--) { const [a, b] = [r.int(0, n - 1), r.int(0, n - 1)]; if (r.chance(0.2)) values[a] = values[b]; else [values[a], values[b]] = [values[b], values[a]] }
    return { root: treeFrom(values, r.int) }
  },
  worst(n) {
    const long = Math.min(483, n >> 3), values = Array.from({ length: n }, (_, i) => i + 1)
    values[n - 1 - long] = 0
    return { root: treeFrom(values, (lo, hi) => (hi > n - 1 - long ? hi : (lo + hi) >> 1)) }
  },
  approaches: [{ code: { js: `
function largestBranch(root) {
  let best = 0, count = 0, start = 0, last = -1;
  function visit(node) {
    if (!node) return;
    const begin = count;
    visit(node.left);
    if (node.value <= last) start = count;       //@ fall compare
    last = node.value;                           //@ read
    count++;                                     //@ read
    visit(node.right);
    if (start <= begin) {                        //@ test
      best = Math.max(best, count - begin);      //@ best
    }
  }
  visit(root);
  return best;                                   //@ done
}
` } }],
}
