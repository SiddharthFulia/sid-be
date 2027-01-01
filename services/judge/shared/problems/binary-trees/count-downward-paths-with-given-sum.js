// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function deep(n, value) {
  const long = n < 4 ? n : Math.min(480, n >> 1), cells = [value(0)]
  for (let i = 1; i < long; i++) cells.push(value(i), null)
  if (n === long && n > 1) cells.pop()
  for (let i = long; i < n; i++) cells.push(value(i))
  return cells
}
const line = (n, v) => [v, ...Array.from({ length: 2 * n - 3 }, (_, i) => (i % 2 ? null : v))]
export default {
  level: 'medium',
  sections: ['hashing', 'tree-techniques'],
  call: {
    name: 'countLines',
    takes: {
      root: { type: 'tree', label: 'Results of the departments', min: -1000, max: 1000, least: 0, upTo: 50000, most: 11 },
      target: { type: 'int', label: 'Sum of a line', min: -500000, max: 500000 },
    },
    gives: 'int',
  },
  examples: [
    { in: { root: [5, -1, 4, 6, 1, -3, 2, null, null, null, null, 3], target: 4 }, out: 3, why: 'The lines are 5 - 1, the 4 alone, and 4 - 3 + 3. The last one begins with the second and goes on.' },
    { in: { root: [0, 0, 0], target: 0 }, out: 5, why: 'Each of the three departments alone, and the management with the one on the left or the one on the right.' },
    { in: { root: [1, 2, 3], target: 6 }, out: 0, why: '2 + 1 + 3 would be 6, but this way goes up and then down again. That is no line.' },
  ],
  cases: [
    { name: 'No department', in: { root: [], target: 0 } },
    { name: 'One department that fits', in: { root: [7], target: 7 } },
    { name: 'One department, target 0', in: { root: [7], target: 0 } },
    { name: 'The line hangs in the middle', in: { root: [10, 5, -3, 3, 2, null, 11, 3, -2, null, 1], target: 8 } },
    { name: 'Same sum on both sides', in: { root: [2, 3, 3, 1, 4, 4, 1], target: 4 } },
    { name: 'Comes back to the target', in: { root: [3, 2, null, -2, null, 0, null, 1, -1], target: 3 } },
    { name: 'Losses only', in: { root: [-2, null, -3, -1, -2], target: -5 } },
    { name: '500 levels with 0', in: { root: line(500, 0), target: 0 } },
    { name: '500 levels with 1,000', in: { root: line(500, 1000), target: 500000 } },
    { name: '500 levels with -1,000', in: { root: line(500, -1000), target: -500000 } },
  ],
  large: [1000, 50000],
  random: (r, n = r.int(0, 11)) => ({ root: r.tree(n, n > 11 ? -9 : -4, n > 11 ? 9 : 5), target: r.int(-2, 5) }),
  worst: (n) => ({ root: deep(n, (i) => ((i * 5) % 7) - 3), target: 3 }),
  approaches: [{ code: { js: `
function countLines(root, target) {
  const seen = new Map([[0, 1]]);                     //@ begin
  let count = 0;
  function walk(node, sum) {
    if (!node) return;
    sum += node.value;                                //@ sum
    count += seen.get(sum - target) ?? 0;             //@ ask
    seen.set(sum, (seen.get(sum) ?? 0) + 1);          //@ put
    walk(node.left, sum);
    walk(node.right, sum);
    seen.set(sum, seen.get(sum) - 1);                 //@ leave
  }
  walk(root, 0);
  return count;                                       //@ end
}
` } }],
}
