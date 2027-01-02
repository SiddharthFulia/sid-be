// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['graph-search'],
  call: {
    name: 'levels',
    takes: { root: { type: 'tree', label: 'Tree, level by level', min: -1000, max: 1000, least: 0, upTo: 10000, most: 15 } },
    gives: 'int[][]',
  },
  examples: [
    { in: { root: [7, 4, 9, null, 5, 8, 11] }, out: [[7], [4, 9], [5, 8, 11]], why: 'The 4 has no left child, so the lowest level begins with its right child 5.' },
    { in: { root: [3, 2, null, 1] }, out: [[3], [2], [1]], why: 'Every node has only a left child. Each level holds one value.' },
    { in: { root: [] }, out: [], why: 'Without a root there is nothing to list.' },
  ],
  hidden: [
    { name: 'Only the root', in: { root: [5] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Equal values', in: { root: [1, 1, 1, 1, null, null, 1] }, breaks: 'Code that asks for the size of the queue again.', catches: ['Asks for the size of the queue again', 'Lists the gaps as well'] },
    { name: 'Only right children', in: { root: [1, null, 2, null, 3, null, 4] }, breaks: 'Code that lists the gaps as well.', catches: ['Lists the gaps as well'] },
    { name: 'Smallest and largest', in: { root: [0, -1000, 1000] }, breaks: 'Code that asks for the size of the queue again.', catches: ['Asks for the size of the queue again'] },
    { name: '500 levels', in: { root: [0, ...Array.from({ length: 997 }, (_, i) => (i % 2 ? null : i + 1))] }, breaks: 'Code that lists the gaps as well.', catches: ['Lists the gaps as well'] },
    { name: 'Random, size 10,000', size: 10000, make: 'random', breaks: 'Code that asks for the size of the queue again, or that lists the gaps as well.', catches: ['Asks for the size of the queue again', 'Lists the gaps as well'] },
    { name: 'Hardest, size 10,000', size: 10000, make: 'worst', breaks: 'Code that asks for the size of the queue again, or that lists the gaps as well.', catches: ['Asks for the size of the queue again', 'Lists the gaps as well'] },
  ],
  random: (r, n = r.int(0, 12)) => ({ root: r.tree(n, -9, 40) }),
  worst: (n) => ({ root: Array.from({ length: n }, (_, i) => i % 1000) }),
  approaches: [{ code: { js: `
function levels(root) {
  const result = [];

  function walk(node, depth) {
    if (!node) return;
    if (depth === result.length) result.push([]);   //@ store new
    result[depth].push(node.value);                 //@ store
    walk(node.left, depth + 1);                     //@ deeper
    walk(node.right, depth + 1);                    //@ deeper
  }

  walk(root, 0);                                    //@ begin
  return result;                                    //@ end
}
` } }],
}
