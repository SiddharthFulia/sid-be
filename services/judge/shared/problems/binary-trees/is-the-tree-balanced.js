// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const chain = (n) => { const out = [0]; for (let i = 1; i < n; i++) out.push(null, i % 100); return out }
export default {
  level: 'easy',
  call: {
    name: 'isBalanced',
    takes: { root: { type: 'tree', label: 'Tree, level by level', min: -1000, max: 1000, least: 0, upTo: 100000, most: 12 } },
    gives: 'bool',
  },
  examples: [
    { in: { root: [5, 3, 8, 1, null, 6, 9, 2, null, null, 7] }, out: false, why: 'Both sides of the root have 3 levels. But at the 3 there are 2 levels on the left and none on the right.' },
    { in: { root: [4, 2, 6, 1, 3] }, out: true, why: 'At the root it is 2 levels against 1, which is allowed. All other nodes have equal sides.' },
    { in: { root: [1, null, 2, null, 3] }, out: false, why: 'The root has nothing on the left and 2 levels on the right.' },
  ],
  hidden: [
    { name: 'Empty tree', in: { root: [] }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'Only the root', in: { root: [1] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'All levels full', in: { root: [1, 2, 3, 4, 5, 6, 7] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Leaves on very different levels', in: { root: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, null, 11, null, null, null, 12] }, breaks: 'Code that compares the numbers of nodes.', catches: ['Compares the nearest and the farthest leaf', 'Compares the numbers of nodes'] },
    { name: 'Fault deep on the right', in: { root: [1, 2, 3, 4, 5, 6, 7, 8, null, null, null, null, null, null, 9, null, null, null, 10] }, breaks: 'Code that compares the two sides of the root only.', catches: ['Compares the two sides of the root only'] },
    { name: 'A line of four', in: { root: [1, 2, null, 3, null, 4] }, breaks: 'Code that compares the nearest and the farthest leaf.', catches: ['Compares the nearest and the farthest leaf', 'Goes on counting with the -1'] },
    { name: 'Two lines of three', in: { root: [1, 2, 3, 4, null, null, 5, 6, null, null, 7] }, breaks: 'Code that goes on counting with the -1.', catches: ['Compares the two sides of the root only', 'Compares the nearest and the farthest leaf', 'Goes on counting with the -1'] },
    { name: '500 levels', in: { root: chain(500) }, breaks: 'Code that compares the nearest and the farthest leaf, or that goes on counting with the -1.', catches: ['Compares the nearest and the farthest leaf', 'Goes on counting with the -1'] },
    { name: 'Smallest and largest number', in: { root: [0, -1000, 1000, null, null, null, 5] }, breaks: 'Code that compares the numbers instead of the heights.' },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Code that goes on counting with the -1.', catches: ['Goes on counting with the -1'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Code that compares the numbers of nodes.', catches: ['Compares the numbers of nodes'] },
  ],
  random: (r, n = r.int(0, 11)) => ({ root: n > 11 || r.chance(0.6) ? r.tree(n, 0, 99) : Array.from({ length: n }, () => r.int(0, 99)) }),
  worst: (n) => ({ root: Array.from({ length: n }, (_, i) => i % 1000) }),
  approaches: [{ code: { js: `
function isBalanced(root) {
  function height(node) {
    if (!node) return 0;                                     //@ empty
    const left = height(node.left);                          //@ down
    if (left < 0) return -1;                                 //@ stop
    const right = height(node.right);                        //@ down
    if (right < 0 || Math.abs(left - right) > 1) return -1;  //@ apart
    return Math.max(left, right) + 1;                        //@ up
  }

  return height(root) >= 0;                                  //@ end
}
` } }],
}
