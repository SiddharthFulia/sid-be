// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function kidsOf(cells) {
  const kids = cells.map(() => [null, null])
  let at = 1
  cells.forEach((v, i) => { if (v !== null) for (const side of [0, 1]) { if (at < cells.length && cells[at] !== null) kids[i][side] = at; at++ } })
  return kids
}
const onlyEnds = (cells) => { const kids = kidsOf(cells); return cells.map((v, i) => (v !== null && kids[i].some((k) => k !== null) ? 0 : v)) }
const longWay = (n) => [0, ...Array.from({ length: n - 2 }, () => [null, 0]).flat(), 3, 8]
export default {
  level: 'easy',
  sections: ['binary-trees', 'backtracking'],
  call: {
    name: 'coinsForAda',
    takes: { root: { type: 'tree', label: 'Tree, level by level', min: -1000000, max: 1000000, least: 1, upTo: 100000, most: 12 } },
    gives: 'int',
    valid({ root }) {
      const kids = kidsOf(root), i = root.findIndex((v, k) => v && kids[k].some((x) => x !== null))
      if (i >= 0) return `Tree: only the ends hold coins. The ${root[i]} has a node below it, so write a 0 there.`
    },
  },
  examples: [
    { in: { root: [0, 0, 0, 0, 6, 12, 5, 4, 9] }, out: 6, why: 'Ada goes left. There Ben can end the walk with 6 or let Ada choose between 4 and 9. He takes the 6. On the right he would end it with 5.' },
    { in: { root: [0, 5, 0, null, null, 0, null, 3, 8] }, out: 8, why: 'Ada goes right. Ben has only one way on, and then Ada can choose the 8.' },
    { in: { root: [0, -4, 0, null, null, -9, 2] }, out: -4, why: 'Ada has to pay either way. If she went right, hoping for the 2, Ben would lead her to the −9.' },
    { in: { root: [6] }, out: 6, why: 'The entrance is an end already. Nobody chooses anything.' },
  ],
  cases: [
    { name: 'One fork', in: { root: [0, 3, 8] } },
    { name: 'One way on, then Ben chooses', in: { root: [0, 0, null, 3, 8] } },
    { name: 'A single line', in: { root: [0, null, 0, null, 0, null, -2] } },
    { name: 'All ways cost coins', in: { root: [0, 0, 0, -5, -3, -8, -1] } },
    { name: 'The largest and the smallest number', in: { root: [0, 0, 0, 1000000, -1000000, -999999, 1000000] } },
    { name: 'Both have only one way at some fork', in: { root: [0, 0, 0, 0, null, null, 0, 4, 7, 9, 6] } },
    { name: 'All ends are equal', in: { root: [0, 0, 0, 5, 5, 5, 5] } },
    { name: 'The best end is a trap', in: { root: [0, 0, 0, 1, 20, 4, 5] } },
    { name: '500 levels', in: { root: longWay(500) } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 12)) => ({ root: onlyEnds(r.chance(0.6) || n > 12 ? r.tree(n, ...(n > 12 ? [-1000000, 1000000] : [-9, 30])) : Array.from({ length: n }, () => r.int(-9, 30))) }),
  worst: (n) => ({ root: onlyEnds(Array.from({ length: n }, (_, i) => i)) }),
  approaches: [{ code: { js: `
function coinsForAda(root) {
  const nodes = [root], above = [-1], ada = [true], value = [];
  for (let i = 0; i < nodes.length; i++) {                 //@ collect
    const node = nodes[i], isEnd = !node.left && !node.right;
    value.push(isEnd ? node.value : ada[i] ? -Infinity : Infinity);   //@ collect
    for (const child of [node.left, node.right]) {
      if (!child) continue;
      nodes.push(child);
      above.push(i);
      ada.push(!ada[i]);
    }
  }
  for (let i = nodes.length - 1; i > 0; i--) {
    const p = above[i];
    value[p] = ada[p] ? Math.max(value[p], value[i]) : Math.min(value[p], value[i]);   //@ hand
  }
  return value[0];                                         //@ result
}
` } }],
}
