// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function deep(n) {
  const long = n < 4 ? n : Math.min(480, n >> 1), cells = [1]
  for (let i = 1; i < long; i++) cells.push(null, i % 1000 + 1)
  for (let i = long; i < n; i++) cells.push((i * 7) % 1000 + 1)
  return cells
}
export default {
  level: 'medium',
  call: {
    name: 'columnsOf',
    takes: { root: { type: 'tree', label: 'Shoots, level by level', min: 1, max: 1000, upTo: 50000, most: 10 } },
    gives: 'int[][]',
  },
  examples: [
    { in: { root: [50, 30, 60, 10, 70, 40, 20, null, null, null, 90] }, out: [[10], [30], [50, 40, 70], [60, 90], [20]], why: 'In the middle column 50 hangs on top. Two floors lower 70 and 40 share one window, so the 40 comes first.' },
    { in: { root: [8, 3, null, null, 5] }, out: [[3], [8, 5]], why: 'Left and then right again leads back to the first column, two floors lower.' },
    { in: { root: [] }, out: [], why: 'Without ivy the ladder stands nowhere.' },
  ],
  hidden: [
    { name: 'One shoot', in: { root: [4] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Only to the left', in: { root: [1, 2, null, 3, null, 4] }, breaks: 'Code that lists the columns in the order they were found.', catches: ['Lists the columns in the order they were found'] },
    { name: 'To and fro in two columns', in: { root: [9, 7, null, null, 5, 3, null, null, 1] }, breaks: 'Code that sorts each column by number and forgets the floor.', catches: ['Sorts each column by number and forgets the floor', 'Lists the columns in the order they were found'] },
    { name: 'Two at one window, larger number left', in: { root: [5, 3, 8, null, 7, 2] }, breaks: 'Code that takes shoots at one window from left to right.', catches: ['Hangs them up in the order of a deep walk', 'Takes shoots at one window from left to right', 'Sorts each column by number and forgets the floor', 'Lists the columns in the order they were found'] },
    { name: 'Three at one window', in: { root: [1, 2, 3, 4, 5, 6, null, null, 9, 8, null, 7] }, breaks: 'Code that hangs them up in the order of a deep walk.', catches: ['Hangs them up in the order of a deep walk', 'Takes shoots at one window from left to right', 'Lists the columns in the order they were found'] },
    { name: 'Equal numbers at one window', in: { root: [1, 2, 3, null, 4, 4] }, breaks: 'Code that lists the columns in the order they were found.', catches: ['Lists the columns in the order they were found'] },
    { name: 'The left part grows far to the right', in: { root: [1, 2, 3, null, 4, null, null, null, 5, null, 6] }, breaks: 'Code that hangs them up in the order of a deep walk, or that lists the columns in the order they were found.', catches: ['Hangs them up in the order of a deep walk', 'Lists the columns in the order they were found'] },
    { name: 'Larger number higher up', in: { root: [90, 80, null, null, 10] }, breaks: 'Code that sorts each column by number and forgets the floor, or that lists the columns in the order they were found.', catches: ['Sorts each column by number and forgets the floor', 'Lists the columns in the order they were found'] },
    { name: 'Smallest and largest number', in: { root: [2, 1000, 1] }, breaks: 'Code that lists the columns in the order they were found.', catches: ['Lists the columns in the order they were found'] },
    { name: '500 levels', in: { root: [1, ...Array.from({ length: 499 }, (_, i) => [null, i + 2]).flat()] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Random, size 50,000', size: 50000, make: 'random', breaks: 'Code that takes shoots at one window from left to right, or that hangs them up in the order of a deep walk.', catches: ['Hangs them up in the order of a deep walk', 'Takes shoots at one window from left to right', 'Sorts each column by number and forgets the floor', 'Lists the columns in the order they were found'] },
    { name: 'Hardest, size 50,000', size: 50000, make: 'worst', breaks: 'Code that takes shoots at one window from left to right, or that sorts each column by number and forgets the floor.', catches: ['Hangs them up in the order of a deep walk', 'Takes shoots at one window from left to right', 'Sorts each column by number and forgets the floor'], near: ['one-walk-per-column: python'] },
  ],
  random: (r, n = r.int(1, 10)) => ({ root: r.tree(n, 1, n > 10 ? 1000 : 99) }),
  worst: (n) => ({ root: deep(n) }),
  approaches: [{ code: { js: `
function columnsOf(root) {
  const columns = new Map();
  let floor = root ? [[root, 0]] : [], low = 0;
  while (floor.length) {
    floor.sort((a, b) => a[0].value - b[0].value);                   //@ sort
    const next = [];
    for (const [node, column] of floor) {
      low = Math.min(low, column);
      if (!columns.has(column)) columns.set(column, []);
      columns.get(column).push(node.value);                          //@ hang
      if (node.left) next.push([node.left, column - 1]);             //@ below
      if (node.right) next.push([node.right, column + 1]);           //@ below
    }
    floor = next;
  }
  const all = [];
  for (let c = low; columns.has(c); c++) { all.push(columns.get(c)); }   //@ end
  return all;                                                        //@ end
}
` } }],
}
