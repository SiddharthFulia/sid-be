// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function deep(n) {
  const long = n <= 500 ? n : 480, value = (i) => (i % 5 === 3 ? -(i % 40) : (i * 7) % 100), cells = [value(0)]
  for (let i = 1; i < long; i++) cells.push(value(i), null)
  if (n === long) cells.pop()
  for (let i = long; i < n; i++) cells.push(value(i))
  return cells
}
export default {
  level: 'hard',
  sections: ['tree-techniques'],
  call: {
    name: 'bestPath',
    takes: { root: { type: 'tree', label: 'Tree, level by level', min: -1000, max: 1000, least: 1, upTo: 20000, most: 11 } },
    gives: 'int',
  },
  examples: [
    { in: { root: [-8, 5, 6, 3, -4, null, null, -2, -6, 9] }, out: 13, why: 'The path 3, 5, -4, 9. It accepts the loss of 4 because the 9 behind it is worth more, and it stays away from the root.' },
    { in: { root: [-3, -7, -2] }, out: -2, why: 'Every place costs points. The path has to have one place, so take the cheapest.' },
    { in: { root: [1, 4, null, 7, 6] }, out: 17, why: 'The path 7, 4, 6. The 1 cannot be added: a path that comes from the 7 and goes on to the 1 has to leave out the 6.' },
  ],
  hidden: [
    { name: 'A single loss', in: { root: [-5] }, breaks: 'Code that lets the best path begin with 0 points.', catches: ['Lets the best path begin with 0 points'] },
    { name: 'Only losses', in: { root: [-9, -4, -6, -8, -3] }, breaks: 'Code that looks only at paths through the root, or that lets the best path begin with 0 points.', catches: ['Lets the best path begin with 0 points', 'Looks only at paths through the root'] },
    { name: 'All zeros', in: { root: [0, 0, 0] }, breaks: 'Code that uses 0 as a sign for “nothing found yet”.' },
    { name: 'A fork below a gain', in: { root: [2, 3, null, 4, 5] }, breaks: 'Code that hands both arms up to the parent.', catches: ['Hands both arms up to the parent', 'Looks only at paths through the root'] },
    { name: 'Through the root', in: { root: [2, 3, 4, 5, -1, -1, 6] }, breaks: 'The smaller of two values where the larger one is meant, or the other way round.' },
    { name: 'One place is better than any longer path', in: { root: [-5, 20, -1, -3, -8, 4, 2] }, breaks: 'Code that keeps an arm that makes a loss.', catches: ['Keeps an arm that makes a loss', 'Looks only at paths through the root'] },
    { name: 'A gain behind two losses', in: { root: [10, -2, null, -3, null, 8] }, breaks: 'The smaller of two values where the larger one is meant, or the other way round.' },
    { name: 'A gain that is not worth the way', in: { root: [10, -6, null, -3, null, 8] }, breaks: 'The smaller of two values where the larger one is meant, or the other way round.' },
    { name: 'Smallest and largest value', in: { root: [-1000, 1000, 1000] }, breaks: 'The smaller of two values where the larger one is meant, or the other way round.' },
    { name: '500 levels', in: { root: deep(500) }, breaks: 'The smaller of two values where the larger one is meant, or the other way round.' },
    { name: 'Random, size 20,000', size: 20000, make: 'random', breaks: 'Code that hands both arms up to the parent.', catches: ['Hands both arms up to the parent'] },
    { name: 'Hardest, size 20,000', size: 20000, make: 'worst', breaks: 'Code that hands both arms up to the parent.', catches: ['Hands both arms up to the parent'], near: ['every-top: js'] },
  ],
  random: (r, n = r.int(1, 11)) => ({ root: n > 11 ? r.tree(n, -1000, 1000) : r.tree(n, r.pick([-20, -20, -9, -30]), r.pick([20, 9, 20, -1])) }),
  worst: (n) => ({ root: deep(n) }),
  approaches: [{ code: { js: `
function bestPath(root) {
  let best = root.value;                               //@ begin

  function arm(node) {
    if (!node) return 0;                               //@ empty
    const left = Math.max(0, arm(node.left));          //@ down drop
    const right = Math.max(0, arm(node.right));        //@ down drop
    best = Math.max(best, node.value + left + right);  //@ best
    return node.value + Math.max(left, right);         //@ up
  }

  arm(root);
  return best;                                         //@ end
}
` } }],
}
