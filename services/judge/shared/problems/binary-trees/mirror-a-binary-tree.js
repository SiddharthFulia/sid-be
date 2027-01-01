// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const branch = (n) => { const out = [0]; for (let i = 1; i < n; i++) out.push(i % 100, null); while (out.at(-1) === null) out.pop(); return out }
export default {
  level: 'easy',
  call: {
    name: 'mirrorTree',
    takes: { root: { type: 'tree', label: 'Tree, level by level', min: -1000, max: 1000, least: 0, upTo: 10000, most: 12 } },
    gives: 'tree',
  },
  examples: [
    { in: { root: [5, 2, 8, 1, 4, null, 9] }, out: [5, 8, 2, 9, null, 4, 1], why: 'The 8 with its 9 goes to the left and the 2 with its two children to the right. The 9 and the pair 1 and 4 change sides too.' },
    { in: { root: [3, 6, null, 7] }, out: [3, null, 6, null, 7], why: 'A branch that only goes left becomes one that only goes right.' },
    { in: { root: [] }, out: [], why: 'An empty tree looks the same in the mirror.' },
  ],
  cases: [
    { name: 'Only the root', in: { root: [4] } },
    { name: 'A single left child', in: { root: [1, 2] } },
    { name: 'All levels full', in: { root: [1, 2, 3, 4, 5, 6, 7] } },
    { name: 'The same in the mirror', in: { root: [1, 2, 2, 3, null, null, 3] } },
    { name: 'Equal values in another shape', in: { root: [1, 1, 1, 1] } },
    { name: 'A zigzag', in: { root: [1, 2, null, null, 3, 4, null, null, 5] } },
    { name: 'Smallest and largest value', in: { root: [0, -1000, 1000] } },
    { name: '500 levels', in: { root: branch(500) } },
  ],
  large: [1000, 10000],
  random: (r, n = r.int(0, 11)) => ({ root: r.tree(n, 0, 99) }),
  worst: (n) => ({ root: Array.from({ length: n }, (_, i) => i % 1000) }),
  approaches: [{ code: { js: `
function mirrorTree(root) {
  const waiting = root ? [root] : [];                   //@ begin
  for (let i = 0; i < waiting.length; i++) {
    const node = waiting[i];                            //@ swap
    [node.left, node.right] = [node.right, node.left];  //@ swap
    if (node.left) waiting.push(node.left);             //@ add
    if (node.right) waiting.push(node.right);           //@ add
  }
  return root;                                          //@ end
}
` } }],
}
