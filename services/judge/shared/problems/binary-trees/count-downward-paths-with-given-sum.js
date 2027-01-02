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
  hidden: [
    { name: 'No department', in: { root: [], target: 0 }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'One department that fits', in: { root: [7], target: 7 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'One department, target 0', in: { root: [7], target: 0 }, breaks: 'Code that enters the sum before asking.', catches: ['Enters the sum before asking'] },
    { name: 'The line hangs in the middle', in: { root: [10, 5, -3, 3, 2, null, 11, 3, -2, null, 1], target: 8 }, breaks: 'Code that counts only lines that begin at the top.', catches: ['Counts only lines that begin at the top'] },
    { name: 'Same sum on both sides', in: { root: [2, 3, 3, 1, 4, 4, 1], target: 4 }, breaks: 'Code that leaves the sums of finished branches in the map.', catches: ['Counts only lines that begin at the top', 'Leaves the sums of finished branches in the map'] },
    { name: 'Comes back to the target', in: { root: [3, 2, null, -2, null, 0, null, 1, -1], target: 3 }, breaks: 'Code that stops a line as soon as it hits the target.', catches: ['Stops a line as soon as it hits the target'] },
    { name: 'Losses only', in: { root: [-2, null, -3, -1, -2], target: -5 }, breaks: 'Code that counts only lines that begin at the top.', catches: ['Counts only lines that begin at the top'] },
    { name: '500 levels with 0', in: { root: line(500, 0), target: 0 }, breaks: 'Code that enters the sum before asking, or that stops a line as soon as it hits the target.', catches: ['Counts only lines that begin at the top', 'Stops a line as soon as it hits the target', 'Enters the sum before asking'] },
    { name: '500 levels with 1,000', in: { root: line(500, 1000), target: 500000 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: '500 levels with -1,000', in: { root: line(500, -1000), target: -500000 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Random, size 50,000', size: 50000, make: 'random', breaks: 'Code that leaves the sums of finished branches in the map, or that stops a line as soon as it hits the target.', catches: ['Counts only lines that begin at the top', 'Leaves the sums of finished branches in the map', 'Stops a line as soon as it hits the target'] },
    { name: 'Hardest, size 50,000', size: 50000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Walk down from every department” runs out of time here in Python.', catches: ['Counts only lines that begin at the top', 'Leaves the sums of finished branches in the map', 'Stops a line as soon as it hits the target'], near: ['every-start'] },
  ],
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
