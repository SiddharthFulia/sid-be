// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function deep(n) {
  const long = Math.min(Math.ceil(n / 8), 484), cells = [0]
  for (let i = 1; i < long; i++) cells.push(i, null)
  if (n === long && n > 1) cells.pop()
  for (let i = long; i < n; i++) cells.push((i * 7) % 1000)
  return cells
}
export default {
  level: 'medium',
  call: {
    name: 'seenFromRight',
    takes: { root: { type: 'tree', label: 'Tree, level by level', min: -1000, max: 1000, least: 0, upTo: 100000, most: 11 } },
    gives: 'int[]',
  },
  examples: [
    { in: { root: [6, 2, 9, 4, 7, null, null, null, null, 5] }, out: [6, 9, 7, 5], why: 'The right part ends with the 9. Below it nothing stands in the way, so you see the 7 and the 5 of the left part.' },
    { in: { root: [3, 1, 8, null, 4, null, 2] }, out: [3, 8, 2], why: 'Here the right part reaches down to the last level and hides everything on the left.' },
    { in: { root: [5, 1] }, out: [5, 1], why: 'The 1 is a left child, but it is alone on its level.' },
    { in: { root: [] }, out: [], why: 'There is no level, so there is nothing to see.' },
  ],
  cases: [
    { name: 'Only the root', in: { root: [7] } },
    { name: 'A branch to the left', in: { root: [1, 2, null, 3, null, 4] } },
    { name: 'A branch to the right', in: { root: [1, null, 2, null, 3, null, 4] } },
    { name: 'The left part goes deeper', in: { root: [10, 20, 30, 40, null, null, null, 50, 60, null, null, 70] } },
    { name: 'The right part turns to the left', in: { root: [1, 2, 3, null, 4, 5, null, 6] } },
    { name: 'Only equal values', in: { root: [2, 2, 2, 2, null, null, 2] } },
    { name: 'Smallest and largest value', in: { root: [0, 1000, -1000] } },
    { name: 'All places taken', in: { root: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(0, 11)) => ({ root: r.tree(n, 0, n > 11 ? 999 : 30) }),
  worst: (n) => ({ root: deep(n) }),
  approaches: [{ code: { js: `
function seenFromRight(root) {
  const seen = [];

  function walk(node, depth) {
    if (!node) return;
    if (depth === seen.length) {   //@ known
      seen.push(node.value);       //@ new
    }
    walk(node.right, depth + 1);   //@ right
    walk(node.left, depth + 1);    //@ left
  }

  walk(root, 0);
  return seen;                     //@ end
}
` } }],
}
