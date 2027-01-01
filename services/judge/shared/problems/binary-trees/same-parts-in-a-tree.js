// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function deep(n) {
  const long = Math.min(480, n), cells = [7]
  for (let i = 1; i < long; i++) cells.push(7, null)
  if (n === long && n > 1) cells.pop()
  for (let i = long; i < n; i++) cells.push(7)
  return cells
}
export default {
  level: 'medium',
  sections: ['hashing', 'tree-techniques'],
  call: {
    name: 'partsInAdvance',
    takes: { root: { type: 'tree', label: 'Pieces, level by level', min: 1, max: 1000, least: 1, upTo: 5000, most: 9 } },
    gives: 'int[]',
  },
  same: 'any order',
  examples: [
    { in: { root: [70, 40, 70, 20, 30, 40, 20, null, null, null, null, 20, 30] }, out: [20, 30, 40], why: 'The 40 with 20 and 30 on it occurs twice, 30 alone twice and 20 alone three times. The two 70 are different parts.' },
    { in: { root: [10, 40, 40, 20, 30, 30, 20] }, out: [20, 30], why: 'The two parts with 40 at the top are mirrored: 20 is on the left once and on the right once. So they are not the same.' },
    { in: { root: [8, 8, null, 8] }, out: [], why: 'All three pieces have type 8, but the parts have 3, 2 and 1 pieces.' },
  ],
  cases: [
    { name: 'One piece', in: { root: [5] } },
    { name: 'Two equal pieces', in: { root: [3, 6, 6] } },
    { name: 'All pieces different', in: { root: [1, 2, 3, 4, 5, 6] } },
    { name: 'Both halves the same', in: { root: [7, 3, 3, 1, 1, 1, 1] } },
    { name: 'The same pieces on other sides', in: { root: [1, 2, 2, 3, null, null, 3] } },
    { name: 'The same pieces in another shape', in: { root: [1, 2, 2, 3, null, 3, 4, 4] } },
    { name: 'Two kinds with the same type at the top', in: { root: [9, 5, 7, 1, 5, 5, null, null, null, null, null, 1, 5] } },
    { name: 'A mirrored part and a repeated one', in: { root: [6, 2, 2, 1, 3, 3, 1] } },
    { name: 'Smallest and largest type', in: { root: [1000, 1, 1, 1000, null, 1000] } },
    { name: '500 levels, all of one type', in: { root: [7, ...Array.from({ length: 499 }, (_, i) => (i ? [null, 7] : [7])).flat()] } },
  ],
  large: [500, 5000],
  random: (r, n = r.int(1, 9)) => ({ root: r.tree(n, 1, n > 9 ? 5 : 2) }),
  worst: (n) => ({ root: deep(n) }),
  approaches: [{ code: { js: `
function partsInAdvance(root) {
  const kinds = new Map(), times = [0], found = [];
  function kind(node) {
    if (!node) return 0;                                      //@ gap
    const key = [node.value, kind(node.left), kind(node.right)].join();  //@ key
    if (!kinds.has(key)) {
      kinds.set(key, times.length);                           //@ fresh
      times.push(0);                                          //@ fresh
    }
    const number = kinds.get(key);
    times[number]++;                                          //@ count
    if (times[number] === 2) found.push(node.value);          //@ report
    return number;
  }
  kind(root);
  return found;                                               //@ end
}
` } }],
}
