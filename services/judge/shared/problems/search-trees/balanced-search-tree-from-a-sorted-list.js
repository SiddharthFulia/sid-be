// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const kidsOf = (cells) => {
  const kids = cells.map(() => [null, null])
  let at = 1
  cells.forEach((v, i) => { if (v !== null) for (let side = 0; side < 2; side++, at++) if (at < cells.length && cells[at] !== null) kids[i][side] = at })
  return kids
}
const readTree = (cells) => {
  const kids = kidsOf(cells), depth = cells.map(() => 1), open = [], values = []
  let node = cells.length ? 0 : null
  while (node !== null || open.length) {
    while (node !== null) { open.push(node); for (const k of kids[node]) if (k !== null) depth[k] = depth[node] + 1; node = kids[node][0] }
    const i = open.pop()
    values.push(cells[i])
    node = kids[i][1]
  }
  return { values, depth: depth.reduce((a, b) => Math.max(a, b), 0) }
}
const lowestDepth = (n) => (n ? Math.floor(Math.log2(n)) + 1 : 0)
export default {
  level: 'easy',
  call: {
    name: 'buildTree',
    takes: { nums: { type: 'int[]', label: 'Rising numbers', min: -1000000000, max: 1000000000, least: 0, upTo: 40000, most: 10 } },
    gives: 'tree',
    valid({ nums }) {
      const i = nums.findIndex((x, j) => j > 0 && x <= nums[j - 1])
      return i > 0 ? `Rising numbers: ${nums[i]} comes after ${nums[i - 1]}, but it has to be larger.` : undefined
    },
  },
  same: (got, want, { nums }) => {
    const { values, depth } = readTree(got ?? [])
    return values.length === nums.length && values.every((x, i) => x === nums[i]) && depth === lowestDepth(nums.length)
  },
  examples: [
    { in: { nums: [2, 5, 9, 14, 20, 27] }, out: [9, 2, 20, null, 5, 14, 27], why: 'Six numbers need three levels. 14 as the root would be just as good, with 2, 5 and 9 on its left.' },
    { in: { nums: [12, 25, 31] }, out: [25, 12, 31], why: 'Three numbers fit into two levels only in this way. With 12 on top there would be three levels.' },
    { in: { nums: [4] }, out: [4], why: 'A single number is the root.' },
  ],
  cases: [
    { name: 'No numbers', in: { nums: [] } },
    { name: 'Two numbers', in: { nums: [1, 2] } },
    { name: 'Four numbers', in: { nums: [-7, -3, 0, 8] } },
    { name: 'Seven numbers, one tree is right', in: { nums: [1, 2, 3, 4, 5, 6, 7] } },
    { name: 'Eight numbers, one more level', in: { nums: [1, 2, 3, 4, 5, 6, 7, 8] } },
    { name: 'Large gaps', in: { nums: [-1000000000, -5, 1, 1000, 1000000000] } },
  ],
  large: [1000, 40000],
  random(r, n = r.int(0, 10)) {
    let x = r.int(-20, 5)
    return { nums: r.list(n, () => { x += r.int(1, 9); return x }) }
  },
  worst: (n) => ({ nums: range(0, n) }),
  approaches: [{ code: { js: `
function buildTree(nums) {
  function build(lo, hi) {
    if (lo > hi) return null;                           //@ empty
    const middle = (lo + hi) >> 1;                      //@ top
    const node = new TreeNode(nums[middle]);            //@ top
    node.left = build(lo, middle - 1);                  //@ left
    node.right = build(middle + 1, hi);                 //@ right
    return node;
  }

  return build(0, nums.length - 1);                     //@ done
}
` } }],
}
