// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const from = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function kidsOf(cells) {
  const kids = cells.map(() => [null, null])
  let at = 1
  cells.forEach((v, i) => { if (v !== null) for (const side of [0, 1]) { if (at < cells.length && cells[at] !== null) kids[i][side] = at; at++ } })
  return kids
}
function wordsOf(cells) {
  const kids = kidsOf(cells), words = [], spots = [], todo = [cells.length ? 0 : null]
  while (todo.length) {
    const i = todo.pop()
    words.push(i === null ? '.' : `${cells[i]}`); spots.push(i)
    if (i !== null) todo.push(kids[i][1], kids[i][0])
  }
  return { words, spots }
}
const textOf = (cells) => wordsOf(cells).words.join('/')
function parse(text) {
  const words = text.split('/'), values = [], kids = [], open = [[null, 0, 1]]
  let most = 0
  for (const w of words) {
    if (!open.length || !/^(\.|-?\d+)$/.test(w)) return null
    const [parent, side, deep] = open.pop()
    if (w === '.') continue
    const me = values.length
    values.push(Number(w)); kids.push([null, null])
    if (parent !== null) kids[parent][side] = me
    most = Math.max(most, deep)
    open.push([me, 1, deep + 1], [me, 0, deep + 1])
  }
  return open.length ? null : { values, kids, most }
}
function level({ values, kids }) {
  const out = [], waiting = values.length ? [0] : []
  for (const i of waiting) { out.push(i === null ? null : values[i]); if (i !== null) waiting.push(...kids[i]) }
  while (out.length && out.at(-1) === null) out.pop()
  return out
}
function deep(n) {
  const long = n < 4 ? n : Math.min(480, n >> 1), out = [1]
  for (let i = 1; i < long; i++) out.push(i % 9, null)
  if (long === n && n > 1) out.pop()
  for (let i = long; i < n; i++) out.push(i % 9)
  return out
}
const line = (n) => [0, ...from(1, n).flatMap((i) => (i + 1 < n ? [i % 10, null] : [i % 10]))]
export default {
  level: 'medium',
  sections: ['design'],
  call: {
    kind: 'class',
    name: 'TreePost',
    takes: {
      root: { type: 'tree', label: 'Tree to write, level by level', min: -1000, max: 1000, least: 0, upTo: 3000, most: 7 },
      calls: { type: 'calls', label: 'Calls, one after the other', least: 1, upTo: 10, most: 3 },
    },
    does: { write: { gives: 'string' }, read: { takes: { text: 'string' }, gives: 'tree' } },
    valid({ calls }) {
      for (const [verb, text] of calls) {
        if (verb !== 'read') continue
        const tree = typeof text === 'string' || typeof text === 'number' ? parse(`${text}`) : null
        if (!tree) return `“${`${text}`.slice(0, 30)}” is not a complete tree. After each number its left and its right part have to follow, a dot for a gap.`
        if (!tree.values.length) return 'A text to read needs at least one node.'
        if (tree.values.length > 3000 || tree.most > 500) return 'A text may have up to 3,000 nodes and 500 levels.'
        if (tree.values.some((x) => x < -1000 || x > 1000)) return 'The values lie between -1,000 and 1,000.'
      }
    },
  },
  examples: [
    { in: { root: [5, 8, 2, null, 1], calls: [['write'], ['read', '7/./4/9/././.']] }, out: ['5/8/./1/././2/./.', [7, null, 4, 9]], why: 'After 5 comes its left part `8/./1/./.` and then the right part `2/./.`. In the second text a dot follows the 7, so the 4 hangs on the right.' },
    { in: { root: [], calls: [['write'], ['read', '0/-12/././30/./.'], ['read', '4/./.']] }, out: ['.', [0, -12, 30], [4]], why: 'A word can have several letters, and 0 is a value like any other. Each text begins from the front, also the second one.' },
    { in: { root: [1, 2], calls: [['write']] }, out: ['1/2/././.'], why: 'The dots tell where the 2 hangs. If it were on the right, the text would be `1/./2/./.`.' },
  ],
  hidden: [
    { name: 'One node', in: { root: [6], calls: [['write'], ['read', '3/./.']] }, breaks: 'Code that leaves out the gaps when writing.', catches: ['Leaves out the gaps when writing'] },
    { name: 'Three full levels', in: { root: [1, 2, 3, 4, 5, 6, 7], calls: [['write'], ['read', '7/6/5/././4/././3/2/././1/./.']] }, breaks: 'Code that leaves out the gaps when writing.', catches: ['Leaves out the gaps when writing'] },
    { name: 'Lines to the left and to the right', in: { root: [1, 2, null, 3], calls: [['write'], ['read', '1/./2/./3/./.'], ['read', '1/2/3/./././.']] }, breaks: 'Code that goes on in the next text where the last one ended.', catches: ['Leaves out the gaps when writing', 'Goes on in the next text where the last one ended'] },
    { name: 'Zeros', in: { root: [0, 0, null, null, 0], calls: [['write'], ['read', '0/./0/0/././.'], ['read', '5/0/././0/./.']] }, breaks: 'Code that takes the value 0 for a gap.', catches: ['Leaves out the gaps when writing', 'Goes on in the next text where the last one ended', 'Takes the value 0 for a gap'] },
    { name: 'Smallest and largest value', in: { root: [1000, -1000], calls: [['write'], ['read', '-1000/./1000/./.']] }, breaks: 'Code that reads letter by letter instead of word by word.', catches: ['Leaves out the gaps when writing', 'Reads letter by letter instead of word by word'] },
    { name: 'Equal values', in: { root: [3, 3, 3, null, 3], calls: [['write'], ['read', '3/3/./3/././3/./.']] }, breaks: 'Code that leaves out the gaps when writing.', catches: ['Leaves out the gaps when writing'] },
    { name: 'Ten calls', in: { root: [2, 4], calls: [['read', '1/./.'], ['write'], ['read', '2/1/././.'], ['read', '3/./1/./.'], ['write'], ['read', '4/./.'], ['read', '11/12/././13/./.'], ['write'], ['read', '8/./8/./8/./.'], ['write']] }, breaks: 'Code that goes on in the next text where the last one ended, or that reads letter by letter instead of word by word.', catches: ['Leaves out the gaps when writing', 'Goes on in the next text where the last one ended', 'Reads letter by letter instead of word by word'] },
    { name: 'A line with 500 levels', in: { root: line(12), calls: [['read', textOf(line(500))], ['write']] }, breaks: 'Code that takes the value 0 for a gap, or that leaves out the gaps when writing.', catches: ['Leaves out the gaps when writing', 'Takes the value 0 for a gap'] },
    { name: 'Random, size 3,000', size: 3000, make: 'random', breaks: 'Code that reads letter by letter instead of word by word, or that takes the value 0 for a gap.', catches: ['Leaves out the gaps when writing', 'Reads letter by letter instead of word by word', 'Takes the value 0 for a gap'] },
    { name: 'Hardest, size 3,000', size: 3000, make: 'worst', breaks: 'Code that takes the value 0 for a gap, or that leaves out the gaps when writing.', catches: ['Leaves out the gaps when writing', 'Takes the value 0 for a gap'] },
  ],
  random(r, n) {
    if (n !== undefined) return { root: r.tree(n, -9, 99), calls: [['write'], ['read', textOf(r.tree(n, -9, 99))]] }
    return { root: r.tree(r.int(0, 7), -4, 20), calls: r.list(r.int(1, 3), () => (r.chance(0.4) ? ['write'] : ['read', textOf(r.tree(r.int(1, 5), -4, 20))])) }
  },
  worst: (n) => ({ root: deep(n), calls: [['write'], ['read', textOf(deep(n))]] }),
  approaches: [{ code: { js: `
class TreePost {
  constructor(root) {
    this.root = root;
  }
  write() {
    const words = [], todo = [this.root];                     //@ begin
    while (todo.length) {
      const node = todo.pop();
      words.push(node ? node.value : '.');                    //@ write dot
      if (node) todo.push(node.right, node.left);             //@ write
    }
    return words.join('/');
  }
  read(text) {
    const gate = new TreeNode(0), places = [[gate, 'left']];  //@ cut
    for (const word of text.split('/')) {
      const [parent, side] = places.pop();
      if (word === '.') continue;                             //@ gap
      const node = new TreeNode(Number(word));                //@ node
      parent[side] = node;                                    //@ node
      places.push([node, 'right'], [node, 'left']);           //@ node
    }
    return gate.left;                                         //@ done
  }
}
` } }],
}
