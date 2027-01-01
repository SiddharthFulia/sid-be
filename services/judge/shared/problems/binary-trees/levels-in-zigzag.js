// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'zigzag',
    takes: { root: { type: 'tree', label: 'Tree, level by level', min: -1000, max: 1000, least: 0, upTo: 100000, most: 11 } },
    gives: 'int[][]',
  },
  examples: [
    { in: { root: [4, 7, 2, 9, 1, null, 5, null, null, 3, 8, 6] }, out: [[4], [2, 7], [9, 1, 5], [6, 8, 3]], why: 'Rows 0 and 2 run from left to right, rows 1 and 3 from right to left.' },
    { in: { root: [1, 2, 3, null, 4] }, out: [[1], [3, 2], [4]], why: 'With a single pot in a row both directions are the same.' },
    { in: { root: [] }, out: [], why: 'Without a root there is no pot at all, so there is no row.' },
  ],
  cases: [
    { name: 'Only the root', in: { root: [5] } },
    { name: 'Two rows', in: { root: [1, 2, 3] } },
    { name: 'All places taken, four rows', in: { root: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] } },
    { name: 'A branch to the left', in: { root: [1, 2, null, 3, null, 4] } },
    { name: 'Gaps in the middle', in: { root: [1, 2, 3, 4, null, null, 5, 6, 7, 8, 9] } },
    { name: 'Two long arms', in: { root: [0, 1, 2, 3, null, null, 4, 5, null, null, 6, 7, null, null, 8] } },
    { name: 'Smallest and largest value', in: { root: [0, -1000, 1000] } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(0, 11)) => ({ root: r.tree(n, 0, n > 11 ? 999 : 30) }),
  worst: (n) => ({ root: Array.from({ length: n }, (_, i) => (i * 7) % 1000) }),
  approaches: [{ code: { js: `
function zigzag(root) {
  if (!root) return [];                            //@ empty
  const answer = [];
  let waiting = [root];                            //@ begin
  while (waiting.length > 0) {
    const count = waiting.length, next = [];       //@ count
    const values = new Array(count);               //@ count
    for (let i = 0; i < count; i++) {
      const node = waiting[i];
      if (answer.length % 2 === 0) {
        values[i] = node.value;                    //@ forward
      } else {
        values[count - 1 - i] = node.value;        //@ backward
      }
      if (node.left) next.push(node.left);         //@ children
      if (node.right) next.push(node.right);       //@ children
    }
    answer.push(values);
    waiting = next;
  }
  return answer;                                   //@ end
}
` } }],
}
