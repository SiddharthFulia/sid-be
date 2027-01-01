// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const branch = (n) => { const out = [0]; for (let i = 1; i < n; i++) out.push(i % 1000, null); if (n > 1) out.pop(); return out }
export default {
  level: 'easy',
  sections: ['search-trees'],
  call: {
    name: 'valuesInOrder',
    takes: { root: { type: 'tree', label: 'Tree, level by level', min: -1000, max: 1000, least: 0, upTo: 50000, most: 11, stays: true } },
    gives: 'int[]',
  },
  examples: [
    { in: { root: [7, 3, 9, 5, 1, 4] }, out: [5, 3, 1, 7, 4, 9], why: 'The 3 comes between its children 5 and 1. The 7 comes when 5, 3 and 1 are through, and the 4 comes before its parent 9.' },
    { in: { root: [2, null, 6, 8] }, out: [2, 8, 6], why: 'The 2 has no left part, so it comes at once. The 8 is on the left of the 6.' },
    { in: { root: [] }, out: [], why: 'There is no node, so there is nothing to read.' },
  ],
  cases: [
    { name: 'Only the root', in: { root: [5] } },
    { name: 'A branch to the right', in: { root: [1, null, 2, null, 3, null, 4] } },
    { name: 'A zigzag', in: { root: [1, 2, null, null, 3, 4, null, null, 5] } },
    { name: 'Values as in a search tree', in: { root: [40, 20, 60, 10, 30, 50, 70] } },
    { name: 'Equal values', in: { root: [2, 2, 1, 1, 2] } },
    { name: 'A left child far on the right', in: { root: [1, null, 2, null, 3, 4, 5, 6] } },
    { name: 'Smallest and largest value', in: { root: [0, 1000, -1000] } },
    { name: '700 levels to the left', in: { root: branch(700) } },
  ],
  large: [1000, 50000],
  random: (r, n = r.int(0, 11)) => ({ root: r.tree(n, 0, n > 11 ? 999 : 30) }),
  worst: (n) => ({ root: branch(n) }),
  approaches: [{ code: { js: `
function valuesInOrder(root) {
  const result = [];
  let node = root;
  while (node) {
    if (!node.left) {
      result.push(node.value);                                            //@ write
      node = node.right;                                                  //@ write
      continue;
    }
    let before = node.left;                                               //@ seek
    while (before.right && before.right !== node) before = before.right;  //@ seek
    if (!before.right) {
      before.right = node;                                                //@ lend
      node = node.left;                                                   //@ lend
    } else {
      before.right = null;                                                //@ back
      result.push(node.value);                                            //@ back
      node = node.right;                                                  //@ back
    }
  }
  return result;                                                          //@ end
}
` } }],
}
