// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const from = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function kidsOf(cells) {
  const kids = cells.map(() => [null, null])
  let at = 1
  cells.forEach((v, i) => { if (v !== null) for (const side of [0, 1]) { if (at < cells.length && cells[at] !== null) kids[i][side] = at; at++ } })
  return kids
}
function notes(cells, names) {
  const kids = kidsOf(cells), preorder = [], inorder = [], open = cells.length ? [[0]] : []
  while (open.length) {
    const [i, value] = open.pop()
    if (value !== undefined) { inorder.push(value); continue }
    const name = names[preorder.length], [l, r] = kids[i]
    preorder.push(name)
    if (r !== null) open.push([r])
    open.push([i, name])
    if (l !== null) open.push([l])
  }
  return { preorder, inorder }
}
function level(values, kids) {
  const out = [], waiting = values.length ? [0] : []
  for (const i of waiting) { out.push(i === null ? null : values[i]); if (i !== null) waiting.push(...kids[i]) }
  while (out.length && out.at(-1) === null) out.pop()
  return out
}
function levelsOf(preorder, inorder) {
  const stack = []
  let j = 0, most = 0
  for (const x of preorder) {
    let last = null
    while (stack.length && stack.at(-1)[0] === inorder[j]) { last = stack.pop(); j++ }
    const deep = last ? last[1] + 1 : stack.length ? stack.at(-1)[1] + 1 : 1
    stack.push([x, deep])
    most = Math.max(most, deep)
  }
  while (stack.length && stack.at(-1)[0] === inorder[j]) { stack.pop(); j++ }
  return stack.length ? 0 : most
}
const leftLine = (n) => [0, ...from(1, n).flatMap((i) => (i + 1 < n ? [i, null] : [i]))]
const deep = (n) => { const long = n < 4 ? n : Math.min(480, n >> 1); return [...leftLine(long), ...(long < n ? [null] : []), ...from(long, n)] }
export default {
  level: 'medium',
  call: {
    name: 'rebuildTree',
    takes: {
      preorder: { type: 'int[]', label: 'First note: node, left, right', min: -20000, max: 20000, least: 0, upTo: 20000, most: 8 },
      inorder: { type: 'int[]', label: 'Second note: left, node, right', min: -20000, max: 20000, least: 0, upTo: 20000, most: 8 },
    },
    gives: 'tree',
    valid({ preorder, inorder }) {
      if (preorder.length !== inorder.length) return 'Both notes need the same number of values.'
      const known = new Set(preorder)
      if (known.size < preorder.length) return 'No value may occur twice in a note.'
      if (inorder.some((x) => !known.has(x)) || new Set(inorder).size < inorder.length) return 'Both notes need the same values.'
      return preorder.length && !levelsOf(preorder, inorder) ? 'There is no tree that gives these two notes.' : undefined
    },
  },
  examples: [
    { in: { preorder: [6, 9, 4, 2, 8, 5], inorder: [9, 4, 6, 8, 2, 5] }, out: [6, 9, 2, null, 4, 8, 5], why: 'The first note begins with the root 6. In the second note 9 and 4 stand before the 6, so they are its left part. 8, 2 and 5 are the right part.' },
    { in: { preorder: [3, 5], inorder: [5, 3] }, out: [3, 5], why: 'In the second note the 5 comes before the 3, so it hangs on the left.' },
    { in: { preorder: [3, 5], inorder: [3, 5] }, out: [3, null, 5], why: 'The first note is the same as before. Only the second one tells that the 5 hangs on the right.' },
  ],
  hidden: [
    { name: 'Nothing on the board', in: { preorder: [], inorder: [] }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'One node', in: { preorder: [7], inorder: [7] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'A line to the left', in: { preorder: [4, 3, 2, 1], inorder: [1, 2, 3, 4] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'A line to the right', in: { preorder: [1, 2, 3, 4], inorder: [1, 2, 3, 4] }, breaks: 'Code that takes the place in the whole note for the size of the left part.', catches: ['Takes the place in the whole note for the size of the left part'] },
    { name: 'Zigzag', in: { preorder: [5, 1, 4, 2, 3], inorder: [1, 2, 3, 4, 5] }, breaks: 'Code that takes the place in the whole note for the size of the left part.', catches: ['Takes the place in the whole note for the size of the left part'] },
    { name: 'Full, three levels', in: { preorder: [1, 2, 3, 4, 5, 6, 7], inorder: [3, 2, 4, 1, 6, 5, 7] }, breaks: 'Code that hangs smaller values on the left and larger ones on the right.', catches: ['Takes the place in the whole note for the size of the left part', 'Hangs smaller values on the left and larger ones on the right', 'Uses up the first note, but builds the right part first', 'Goes back up by one node only'] },
    { name: 'Far down on the left, then right', in: { preorder: [9, 8, 7, 6, 20], inorder: [6, 7, 8, 9, 20] }, breaks: 'Code that uses up the first note, but builds the right part first.', catches: ['Uses up the first note, but builds the right part first', 'Goes back up by one node only'] },
    { name: 'Smallest and largest value', in: { preorder: [0, 20000, -20000], inorder: [20000, 0, -20000] }, breaks: 'Code that goes back up by one node only.', catches: ['Hangs smaller values on the left and larger ones on the right', 'Uses up the first note, but builds the right part first', 'Goes back up by one node only'] },
    { name: 'A line with 500 levels', in: notes(leftLine(500), from(0, 500).map((i) => (i * 7) % 500)), breaks: 'Code that hangs smaller values on the left and larger ones on the right.', catches: ['Hangs smaller values on the left and larger ones on the right'] },
    { name: 'Random, size 20,000', size: 20000, make: 'random', breaks: 'Code that uses up the first note, but builds the right part first.', catches: ['Hangs smaller values on the left and larger ones on the right', 'Uses up the first note, but builds the right part first', 'Goes back up by one node only'] },
    { name: 'Hardest, size 20,000', size: 20000, make: 'worst', breaks: 'Code that goes back up by one node only, or that hangs smaller values on the left and larger ones on the right.', catches: ['Hangs smaller values on the left and larger ones on the right', 'Uses up the first note, but builds the right part first', 'Goes back up by one node only'] },
  ],
  random(r, n = r.int(0, 8)) {
    return notes(r.tree(n, 1, 1), n > 8 ? r.shuffle(from(0, n)) : r.shuffle(from(1, 30)).slice(0, n))
  },
  worst: (n) => notes(deep(n), from(0, n)),
  approaches: [{ code: { js: `
function rebuildTree(preorder, inorder) {
  if (!preorder.length) return null;
  const root = new TreeNode(preorder[0]), stack = [root];                     //@ begin
  let due = 0;
  for (let i = 1; i < preorder.length; i++) {
    const node = new TreeNode(preorder[i]);
    let last = null;
    while (stack.length && stack[stack.length - 1].value === inorder[due]) {  //@ off
      last = stack.pop();                                                     //@ off
      due++;                                                                  //@ off
    }
    if (last) last.right = node;                                              //@ right
    else stack[stack.length - 1].left = node;                                 //@ left
    stack.push(node);
  }
  return root;                                                                //@ end
}
` } }],
}
