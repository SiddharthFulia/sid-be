// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const walkFrom = (sorted, top) => {
  const out = [], waiting = [[0, sorted.length - 1]]
  while (waiting.length) {
    const [lo, hi] = waiting.pop()
    if (lo > hi) continue
    const middle = top(lo, hi)
    out.push(sorted[middle])
    waiting.push([middle + 1, hi], [lo, middle - 1])
  }
  return out
}
const treeOf = (values) => {
  const kids = values.map(() => [null, null]), open = []
  let floor = -Infinity
  for (let i = 0; i < values.length; i++) {
    if (values[i] <= floor) return { odd: values[i], floor }
    let last = null
    while (open.length && values[open.at(-1)] < values[i]) { last = open.pop(); floor = values[last] }
    if (last !== null) kids[last][1] = i
    else if (open.length) kids[open.at(-1)][0] = i
    open.push(i)
  }
  return { kids }
}
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
export default {
  level: 'medium',
  sections: ['binary-trees'],
  call: {
    name: 'drawTree',
    takes: { values: { type: 'int[]', label: 'Numbers as they were read', min: 0, max: 1000000000, least: 0, upTo: 50000, most: 10 } },
    gives: 'tree',
    valid({ values }) {
      if (new Set(values).size < values.length) return 'Every number may occur only once.'
      const { odd, floor } = treeOf(values)
      return odd === undefined ? undefined : `No search tree is read like this: ${odd} comes after a number on the right of ${floor}, but it is smaller.`
    },
  },
  examples: [
    { in: { values: [40, 22, 9, 31, 27, 55, 48, 70] }, out: [40, 22, 55, 9, 31, 48, 70, null, null, 27], why: '40 is on top. The four numbers after it are smaller and make up its left side, the last three its right side.' },
    { in: { values: [5, 1, 3] }, out: [5, 1, null, null, 3], why: '3 is larger than 1 but smaller than 5, so it hangs on the right of 1.' },
    { in: { values: [2, 6, 4, 9] }, out: [2, null, 6, 4, 9], why: 'Nothing is smaller than 2, so its left side is empty.' },
  ],
  cases: [
    { name: 'Empty list', in: { values: [] } },
    { name: 'One number', in: { values: [0] } },
    { name: 'Rising, all to the right', in: { values: [1, 2, 3, 4, 5, 6] } },
    { name: 'Falling, all to the left', in: { values: [6, 5, 4, 3, 2, 1] } },
    { name: 'From side to side', in: { values: [10, 90, 20, 80, 30, 70, 40] } },
    { name: 'Far down, then up to the root', in: { values: [50, 40, 30, 20, 10, 60] } },
    { name: 'Far down, then up half the way', in: { values: [50, 40, 10, 20, 30, 45, 48] } },
    { name: 'Smallest and largest number', in: { values: [500, 0, 1000000000] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(0, 10)) {
    let x = 0
    return { values: walkFrom(r.list(n, () => { x += r.int(1, 9); return x }), r.int) }
  },
  worst(n) {
    const long = Math.min(484, n >> 3)
    return { values: walkFrom(Array.from({ length: n }, (_, i) => 3 * i), (lo, hi) => (hi > n - 1 - long ? hi : (lo + hi) >> 1)) }
  },
  approaches: [{ code: { js: `
function drawTree(values) {
  let at = 0;

  function part(limit) {
    if (at === values.length || values[at] > limit) return null;   //@ stop
    const node = new TreeNode(values[at++]);     //@ take
    node.left = part(node.value);                //@ left
    node.right = part(limit);                    //@ right
    return node;
  }

  return part(Infinity);
}
` } }],
}
