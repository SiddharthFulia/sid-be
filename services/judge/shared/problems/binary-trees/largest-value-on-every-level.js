// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function deep(n) {
  const long = n < 4 ? n : Math.min(480, n >> 1), value = (i) => ((i * 37) % 91) - 80, cells = [value(0)]
  for (let i = 1; i < long; i++) cells.push(value(i), null)
  if (n === long && n > 1) cells.pop()
  for (let i = long; i < n; i++) cells.push(value(i))
  return cells
}
export default {
  level: 'easy',
  call: {
    name: 'warmestPerLevel',
    takes: { root: { type: 'tree', label: 'Thermometers, level by level', min: -1000, max: 1000, least: 0, upTo: 100000, most: 11 } },
    gives: 'int[]',
  },
  examples: [
    { in: { root: [4, -7, -2, -3, -12, null, -9, null, null, -8, -15] }, out: [4, -2, -3, -8], why: 'Below the 4 the levels hold -7 and -2, then -3, -12 and -9, then -8 and -15. The -8 hangs below the coldest joint of the level above.' },
    { in: { root: [-6, null, -11, -20] }, out: [-6, -11, -20], why: 'Each level has one joint, so its reading is the warmest one.' },
    { in: { root: [3, 1, 3, 9, 2, 5] }, out: [3, 3, 9], why: 'The 9 hangs below the 1. That the 3 beside it was warmer makes no difference for the next level.' },
  ],
  hidden: [
    { name: 'No joint', in: { root: [] }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'One joint below zero', in: { root: [-5] }, breaks: 'Code that begins each level with 0.', catches: ['Begins each level with 0'] },
    { name: 'Equal readings', in: { root: [-4, -4, -4, -4, null, null, -4] }, breaks: 'Code that begins each level with 0.', catches: ['Begins each level with 0'] },
    { name: 'Warmer from level to level', in: { root: [-9, -8, -10, -7, -6, -5] }, breaks: 'Code that goes down only at the warmest joint.', catches: ['Begins each level with 0', 'Goes down only at the warmest joint', 'Takes the last joint of each level'] },
    { name: 'Warmest left, in the middle, right', in: { root: [0, 7, 2, 1, 8, 3, 2, 1, 2, 3, 4, 5, 6, 7, 9] }, breaks: 'Code that takes the last joint of each level.', catches: ['Goes down only at the warmest joint', 'Takes the last joint of each level'] },
    { name: 'The warm side ends early', in: { root: [1, 50, -30, null, null, -40, -35, -60, null, null, -50] }, breaks: 'Code that keeps the best value of the level above.', catches: ['Begins each level with 0', 'Goes down only at the warmest joint', 'Keeps the best value of the level above', 'Takes the last joint of each level'] },
    { name: 'Coldest and warmest reading', in: { root: [-1000, 1000, -1000, null, -1000] }, breaks: 'Code that keeps the best value of the level above, or that takes the last joint of each level.', catches: ['Begins each level with 0', 'Keeps the best value of the level above', 'Takes the last joint of each level'] },
    { name: 'Pipe with 500 joints', in: { root: [-500, ...Array.from({ length: 998 }, (_, i) => (i % 2 ? null : -499 + i / 2))].slice(0, 998) }, breaks: 'Code that begins each level with 0.', catches: ['Begins each level with 0'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Code that goes down only at the warmest joint, or that keeps the best value of the level above.', catches: ['Begins each level with 0', 'Goes down only at the warmest joint', 'Keeps the best value of the level above', 'Takes the last joint of each level'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Code that goes down only at the warmest joint, or that takes the last joint of each level.', catches: ['Begins each level with 0', 'Goes down only at the warmest joint', 'Keeps the best value of the level above', 'Takes the last joint of each level'] },
  ],
  random: (r, n = r.int(0, 11)) => ({ root: r.tree(n, n > 11 ? -1000 : -30, n > 11 ? 1000 : 9) }),
  worst: (n) => ({ root: deep(n) }),
  approaches: [{ code: { js: `
function warmestPerLevel(root) {
  const warmest = [];

  function walk(node, depth) {
    if (!node) return;
    if (depth === warmest.length) warmest.push(node.value);             //@ first
    else if (node.value > warmest[depth]) warmest[depth] = node.value;  //@ compare
    walk(node.left, depth + 1);                                         //@ down
    walk(node.right, depth + 1);                                        //@ down
  }

  walk(root, 0);                                                        //@ begin
  return warmest;                                                       //@ end
}
` } }],
}
