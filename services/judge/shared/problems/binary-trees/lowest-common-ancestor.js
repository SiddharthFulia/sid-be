// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function deep(n) {
  const long = n <= 500 ? n : 480, cells = [0]
  for (let i = 1; i < long; i++) cells.push(i, null)
  if (n === long) cells.pop()
  for (let i = long; i < n; i++) cells.push(i)
  return cells
}
const lastFound = (n) => (n <= 500 ? n - 1 : 477 + 2 ** Math.floor(Math.log2(n - 478)))
export default {
  level: 'medium',
  sections: ['tree-techniques'],
  call: {
    name: 'commonAncestor',
    takes: {
      root: { type: 'tree', label: 'Tree, level by level', min: 0, max: 199999, least: 1, upTo: 200000, most: 11 },
      a: { type: 'int', label: 'First number, a', min: 0, max: 199999 },
      b: { type: 'int', label: 'Second number, b', min: 0, max: 199999 },
    },
    gives: 'int',
    valid: ({ root, a, b }) => {
      const seen = new Set(root.filter((x) => x !== null))
      if (seen.size < root.filter((x) => x !== null).length) return 'Tree: every number may occur only once.'
      return seen.has(a) && seen.has(b) ? undefined : 'Both numbers have to be in the tree.'
    },
  },
  examples: [
    { in: { root: [6, 2, 9, 8, 1, null, 4, null, null, 7, 3], a: 8, b: 3 }, out: 2, why: 'The 8 hangs on the left below 2, the 3 on the right. The 6 is above both as well, but it is higher up.' },
    { in: { root: [6, 2, 9, 8, 1, null, 4, null, null, 7, 3], a: 1, b: 7 }, out: 1, why: 'The 7 is directly below the 1. A node counts for itself, so the answer is 1 and not 2.' },
    { in: { root: [5, 9, 3], a: 3, b: 9 }, out: 5, why: 'The two hang on different sides of the root. In which order they are given does not matter.' },
  ],
  hidden: [
    { name: 'A single node, asked twice', in: { root: [4], a: 4, b: 4 }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'The root is one of them', in: { root: [1, 2, 3], a: 3, b: 1 }, breaks: '“And” where “or” is meant, or the other way round, in the one condition that matters here.' },
    { name: 'Brother and sister', in: { root: [9, 5, 0, 7, 8], a: 8, b: 7 }, breaks: 'Code that passes up the first of the two that it finds.', catches: ['Goes left or right by size, as in a search tree', 'Passes up the first of the two that it finds'] },
    { name: 'One far below the other', in: { root: [1, 2, null, 3, null, 4, null, 5], a: 2, b: 5 }, breaks: 'Code that does not let a node stand above itself.', catches: ['Does not let a node stand above itself', 'Goes left or right by size, as in a search tree'] },
    { name: 'Different sides, different depths', in: { root: [10, 20, 30, 40, null, null, 50, 60, null, null, 70], a: 60, b: 50 }, breaks: 'Code that goes left or right by size, as in a search tree.', catches: ['Goes left or right by size, as in a search tree', 'Passes up the first of the two that it finds'] },
    { name: 'The same node twice, deep down', in: { root: [3, 1, 2, null, null, 5, 6], a: 5, b: 5 }, breaks: 'Code that does not let a node stand above itself.', catches: ['Does not let a node stand above itself', 'Goes left or right by size, as in a search tree'] },
    { name: '500 levels', in: { root: deep(500), a: 499, b: 250 }, breaks: 'Code that goes left or right by size, as in a search tree.', catches: ['Does not let a node stand above itself', 'Goes left or right by size, as in a search tree'] },
    { name: 'Values as in a search tree', in: { root: [50, 30, 70, 20, 40, 60, 80], a: 20, b: 40 }, breaks: 'Code that passes up the first of the two that it finds.', catches: ['Passes up the first of the two that it finds'] },
    { name: 'Twice the same number, 0', in: { root: [4, 0, 7], a: 0, b: 0 }, breaks: 'Code that takes the number 0 for “not found”, or that needs two different nodes.', catches: ['Does not let a node stand above itself'] },
    { name: 'Random, size 200,000', size: 200000, make: 'random', breaks: 'Code that passes up the first of the two that it finds.', catches: ['Goes left or right by size, as in a search tree', 'Passes up the first of the two that it finds'] },
    { name: 'Hardest, size 200,000', size: 200000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Go down while both are on the same side” runs out of time here in some languages.', catches: ['go-down: js, python', 'Goes left or right by size, as in a search tree', 'Passes up the first of the two that it finds'], near: ['go-down: java, cpp'] },
  ],
  random(r, n = r.int(1, 10)) {
    const shape = r.tree(n), names = r.shuffle(r.list(n, (i) => i))
    let k = 0
    return { root: shape.map((x) => (x === null ? null : names[k++])), a: r.int(0, n - 1), b: r.int(0, n - 1) }
  },
  worst: (n) => ({ root: deep(n), a: lastFound(n), b: Math.max(0, lastFound(n) - 1) }),
  approaches: [{ code: { js: `
function commonAncestor(root, a, b) {
  function search(node) {
    if (!node || node.value === a || node.value === b) return node;  //@ found
    const left = search(node.left);                                  //@ down
    const right = search(node.right);                                //@ down
    if (left && right) return node;                                  //@ both
    return left || right;                                            //@ pass
  }

  return search(root).value;                                         //@ end
}
` } }],
}
