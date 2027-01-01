// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function deep(n, most) {
  const long = Math.min(n, most), cells = [0]
  for (let i = 1; i < long; i++) cells.push(i % 1000, null)
  if (n === long && n > 1) cells.pop()
  for (let i = long; i < n; i++) cells.push((i * 7) % 1000)
  return cells
}
export default {
  level: 'easy',
  sections: ['backtracking'],
  call: {
    name: 'contentsOf',
    takes: { root: { type: 'tree', label: 'Tree, level by level', min: -1000, max: 1000, least: 0, upTo: 100000, most: 11 } },
    gives: 'int[]',
  },
  examples: [
    { in: { root: [5, 2, 8, 6, null, 1, 9] }, out: [5, 2, 6, 8, 1, 9], why: 'The 6 belongs to the 2, so it comes before the 8, although the 8 stands higher up in the tree.' },
    { in: { root: [3, null, 7, 4] }, out: [3, 7, 4], why: 'The 3 has no left part, so its right part follows at once.' },
    { in: { root: [] }, out: [], why: 'A report without headings has an empty table of contents.' },
  ],
  cases: [
    { name: 'Only the root', in: { root: [5] } },
    { name: 'A branch to the left', in: { root: [1, 2, null, 3, null, 4] } },
    { name: 'A branch to the right', in: { root: [1, null, 2, null, 3, null, 4] } },
    { name: 'A zigzag', in: { root: [1, 2, null, null, 3, 4, null, null, 5] } },
    { name: 'Equal values', in: { root: [2, 2, 1, 1, 2] } },
    { name: 'All places taken', in: { root: [1, 2, 3, 4, 5, 6, 7] } },
    { name: 'Values as in a search tree', in: { root: [40, 20, 60, 10, 30, 50, 70] } },
    { name: 'Smallest and largest value', in: { root: [0, 1000, -1000] } },
    { name: '800 levels to the left', in: { root: deep(800, 800) } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(0, 11)) => ({ root: r.tree(n, 0, n > 11 ? 999 : 30) }),
  worst: (n) => ({ root: deep(n, 4984) }),
  approaches: [{ code: { js: `
function contentsOf(root) {
  const result = [];
  const waiting = root ? [root] : [];             //@ begin
  while (waiting.length > 0) {
    const node = waiting.pop();                   //@ take
    result.push(node.value);                      //@ take
    if (node.right) waiting.push(node.right);     //@ right
    if (node.left) waiting.push(node.left);       //@ left
  }
  return result;                                  //@ end
}
` } }],
}
