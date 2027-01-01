// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function deep(n) {
  const long = n <= 500 ? n : 480, cells = [0]
  for (let i = 1; i < long; i++) cells.push(i % 100, null)
  if (n === long) cells.pop()
  for (let i = long; i < n; i++) cells.push(i % 100)
  return cells
}
export default {
  level: 'medium',
  sections: ['tree-techniques'],
  call: {
    name: 'longestWay',
    takes: { root: { type: 'tree', label: 'Tree, level by level', min: -1000, max: 1000, least: 0, upTo: 20000, most: 11 } },
    gives: 'int',
  },
  examples: [
    { in: { root: [7, 4, 9, 2, 6, null, null, 1, null, null, 8, 3, null, null, 5] }, out: 6, why: 'From 3 up over 1 and 2 to the 4, and down over 6 and 8 to the 5. The root is not on this way.' },
    { in: { root: [1, 2, 3, 4] }, out: 3, why: 'From 4 over 2 and 1 to the 3. These are four nodes, but three steps.' },
    { in: { root: [5] }, out: 0, why: 'There is no second node to go to.' },
  ],
  cases: [
    { name: 'Empty tree', in: { root: [] } },
    { name: 'Root with one child', in: { root: [1, null, 2] } },
    { name: 'One branch', in: { root: [1, 2, null, 3, null, 4, null, 5] } },
    { name: 'Through the root', in: { root: [1, 2, 3, 4, null, null, 5, 6, null, null, 7] } },
    { name: 'Two long arms below the right child', in: { root: [1, null, 2, 3, 4, 5, null, null, 6, 7, null, null, 8] } },
    { name: 'Several longest ways', in: { root: [1, 2, 3, 4, 5, 6, 7] } },
    { name: '500 levels', in: { root: deep(500) } },
    { name: 'Smallest and largest number', in: { root: [-1000, 1000, 7] } },
    { name: 'The bend lies below the left child', in: { root: [5, 9, null, 2, 6, 4, null, null, 1] } },
  ],
  large: [1000, 20000],
  random: (r, n = r.int(0, 11)) => ({ root: r.tree(n, 0, 99) }),
  worst: (n) => ({ root: deep(n) }),
  approaches: [{ code: { js: `
function longestWay(root) {
  let best = 0;                           //@ begin

  function height(node) {
    if (!node) return 0;                  //@ empty
    const left = height(node.left);       //@ down
    const right = height(node.right);     //@ down
    best = Math.max(best, left + right);  //@ best
    return Math.max(left, right) + 1;     //@ up
  }

  height(root);
  return best;                            //@ end
}
` } }],
}
