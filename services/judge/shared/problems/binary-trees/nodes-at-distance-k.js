// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function deep(n) {
  const long = n < 4 ? n : Math.min(480, n >> 1), number = (i) => i + 1, cells = [number(0)]
  for (let i = 1; i < long; i++) cells.push(number(i), null)
  if (n === long && n > 1) cells.pop()
  for (let i = long; i < n; i++) cells.push(number(i))
  return cells
}
export default {
  level: 'medium',
  sections: ['tree-techniques'],
  call: {
    name: 'chambersAt',
    takes: {
      root: { type: 'tree', label: 'Chambers, level by level', min: 1, max: 1000000, least: 1, upTo: 50000, most: 11 },
      start: { type: 'int', label: 'Chamber of the ant', min: 1, max: 1000000 },
      k: { type: 'int', label: 'Number of tunnels', min: 0, max: 1000 },
    },
    gives: 'int[]',
    valid({ root, start }) {
      const numbers = root.filter((x) => x !== null)
      if (new Set(numbers).size !== numbers.length) return 'Chambers: every number may occur only once.'
      return numbers.includes(start) ? undefined : `Chamber of the ant: there is no chamber ${start}.`
    },
  },
  same: 'any order',
  examples: [
    { in: { root: [80, 30, 60, 90, 50, null, 20, 40, null, 70, 10, null, null, null, null, null, null, null, 15], start: 50, k: 2 }, out: [15, 90, 80], why: 'Down over 10 to 15. Up to 30 and down to 90. Or up twice to 80. The 60 would be the third tunnel.' },
    { in: { root: [12, 34, 56], start: 34, k: 2 }, out: [56], why: 'The only way with two tunnels goes over the 12 to the other side.' },
    { in: { root: [12, 34, 56], start: 34, k: 3 }, out: [], why: 'After two tunnels the nest ends, and turning round is not allowed.' },
  ],
  cases: [
    { name: 'One chamber, no tunnel', in: { root: [7], start: 7, k: 0 } },
    { name: 'One chamber, but one tunnel to walk', in: { root: [7], start: 7, k: 1 } },
    { name: 'The ant stays where it is', in: { root: [4, 2, 6, 1, 3], start: 2, k: 0 } },
    { name: 'From the top chamber', in: { root: [5, 3, 8, 1, null, 7, 9], start: 5, k: 2 } },
    { name: 'All neighbours', in: { root: [5, 3, 8, 1, 4], start: 3, k: 1 } },
    { name: 'From the lowest left to the lowest right', in: { root: [1, 2, 3, 4, 5, 6, 7], start: 4, k: 4 } },
    { name: 'Turning at every height', in: { root: [9, 5, 6, 3, 4, 7, 8, 1, 2], start: 1, k: 3 } },
    { name: 'A nest without a fork', in: { root: [1, null, 1000000, null, 3, null, 4, null, 5], start: 3, k: 2 } },
    { name: '500 levels, 499 tunnels up', in: { root: [1, ...Array.from({ length: 997 }, (_, i) => (i % 2 ? null : i / 2 + 2))], start: 500, k: 499 } },
    { name: 'More tunnels than there are', in: { root: [1, 2, 3], start: 2, k: 1000 } },
    { name: 'No tunnel at all, the largest number', in: { root: [1000000, 1], start: 1000000, k: 0 } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 11)) {
    const top = n > 11 ? 3 * n : 40, taken = new Set()
    const root = r.tree(n).map((v) => { if (v === null) return null; let x; do x = r.int(1, top); while (taken.has(x)); taken.add(x); return x })
    return { root, start: r.pick([...taken]), k: n > 11 ? r.int(10, 16) : r.int(0, 4) }
  },
  worst: (n) => ({ root: deep(n), start: n, k: 12 }),
  approaches: [{ code: { js: `
function chambersAt(root, start, k) {
  const found = [];
  function down(node, left) {
    if (!node) return;
    if (left === 0) { found.push(node.value); return; }    //@ deep
    down(node.left, left - 1);
    down(node.right, left - 1);
  }
  function climb(node) {
    if (!node) return -1;
    if (node.value === start) {
      down(node, k);                                       //@ start
      return 0;
    }
    for (const [side, other] of [[node.left, node.right], [node.right, node.left]]) {
      const below = climb(side);                           //@ search
      if (below < 0) continue;
      const up = below + 1;                                //@ turn
      if (up === k) found.push(node.value);                //@ self
      else if (up < k) down(other, k - up - 1);            //@ other
      return up;
    }
    return -1;
  }
  climb(root);
  return found;                                            //@ end
}
` } }],
}
