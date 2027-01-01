// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const zigzag = (n) => { const out = [0]; for (let i = 1; i < n; i++) out.push(...(i % 2 ? [i % 100, null] : [null, i % 100])); while (out.at(-1) === null) out.pop(); return out }
export default {
  level: 'easy',
  sections: ['tree-techniques', 'backtracking'],
  call: {
    name: 'depthOf',
    takes: { root: { type: 'tree', label: 'Tree, level by level', min: -1000, max: 1000, least: 0, upTo: 100000, most: 12 } },
    gives: 'int',
  },
  examples: [
    { in: { root: [6, 3, 8, null, 4, 1, null, 7] }, out: 4, why: 'The longest way is 6, 3, 4, 7. It bends to the right at the 3 and to the left at the 4.' },
    { in: { root: [9, null, 2] }, out: 2, why: 'The root has only a right child. It is no leaf itself, so the way ends at the 2.' },
    { in: { root: [] }, out: 0, why: 'There is no node to count.' },
  ],
  cases: [
    { name: 'Only the root', in: { root: [5] } },
    { name: 'Two full levels', in: { root: [2, 1, 3] } },
    { name: 'One branch to the left', in: { root: [1, 2, null, 3, null, 4] } },
    { name: 'One branch to the right', in: { root: [1, null, 2, null, 3, null, 4, null, 5] } },
    { name: 'Short on the left, long on the right', in: { root: [1, 2, 3, null, null, 4, null, 5, null, 6] } },
    { name: 'Smallest and largest value', in: { root: [0, -1000, 1000] } },
    { name: '500 levels', in: { root: zigzag(500) } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(0, 11)) => ({ root: r.tree(n, 0, 99) }),
  worst: (n) => ({ root: Array.from({ length: n }, (_, i) => i % 1000) }),
  approaches: [{ code: { js: `
function depthOf(root) {
  let level = root ? [root] : [];              //@ begin
  let depth = 0;                               //@ begin
  while (level.length > 0) {
    depth++;                                   //@ count
    const below = [];
    for (const node of level) {                //@ next
      if (node.left) below.push(node.left);    //@ next child
      if (node.right) below.push(node.right);  //@ next child
    }
    level = below;                             //@ next
  }
  return depth;                                //@ end
}
` } }],
}
