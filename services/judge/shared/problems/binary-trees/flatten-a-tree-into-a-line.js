// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const leftHands = (n) => [1, ...Array.from({ length: n - 1 }, (_, i) => (i ? [null, i + 2] : [2])).flat()]
export default {
  level: 'medium',
  sections: ['linked-lists'],
  call: {
    name: 'singleFile',
    takes: { root: { type: 'tree', label: 'Hikers, level by level', min: 1, max: 1000, upTo: 30000, most: 8 } },
    gives: 'tree',
  },
  examples: [
    { in: { root: [50, 20, 80, 70, 30, null, 90] }, out: [50, null, 20, null, 70, null, 30, null, 80, null, 90], why: 'Behind 50 comes the left part 20, 70, 30, then the right part 80, 90. Each one hangs on the right of the one before.' },
    { in: { root: [10, 20, null, 30] }, out: [10, null, 20, null, 30], why: 'They walked one behind the other already, but by the left hand.' },
    { in: { root: [] }, out: [], why: 'Without hikers there is nothing to do.' },
  ],
  cases: [
    { name: 'One hiker', in: { root: [7] } },
    { name: 'In single file already', in: { root: [4, null, 3, null, 2, null, 1] } },
    { name: 'One on each hand', in: { root: [1, 2, 3] } },
    { name: 'All hands full', in: { root: [40, 20, 60, 10, 30, 50, 70] } },
    { name: 'The left part ends far on the right', in: { root: [1, 2, 7, null, 3, null, null, null, 4] } },
    { name: 'The left part ends on a left hand', in: { root: [1, 2, 9, null, 3, null, null, 4] } },
    { name: 'A zigzag', in: { root: [5, 3, null, null, 4, 1, null, null, 2] } },
    { name: 'Equal numbers', in: { root: [6, 6, 8, 6, null, null, 6] } },
    { name: 'Smallest and largest number', in: { root: [1000, 1, 1000] } },
    { name: '500 levels, all by the left hand', in: { root: leftHands(500) } },
  ],
  large: [1000, 30000],
  random: (r, n = r.int(1, 8)) => ({ root: r.tree(n, 1, 99) }),
  worst: (n) => ({ root: Array.from({ length: n }, (_, i) => i % 1000 + 1) }),
  approaches: [{ code: { js: `
function singleFile(root) {
  let node = root;                      //@ begin
  while (node) {
    if (node.left) {
      let last = node.left;
      while (last.right) { last = last.right; }  //@ last
      last.right = node.right;          //@ move
      node.right = node.left;           //@ move
      node.left = null;                 //@ move
    }
    node = node.right;                  //@ next
  }
  return root;                          //@ end
}
` } }],
}
