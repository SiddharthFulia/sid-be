// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function kidsOf(cells) {
  const kids = cells.map(() => [null, null])
  let at = 1
  cells.forEach((v, i) => { if (v !== null) for (const side of [0, 1]) { if (at < cells.length && cells[at] !== null) kids[i][side] = at; at++ } })
  return kids
}
function piece(cells, i) {
  const kids = kidsOf(cells), out = [cells[i]], waiting = [i]
  for (const at of waiting) for (const k of kids[at]) { out.push(k === null ? null : cells[k]); if (k !== null) waiting.push(k) }
  while (out.at(-1) === null) out.pop()
  return out
}
function deep(n) {
  const long = n < 4 ? n : Math.min(480, n >> 1), cells = [1]
  for (let i = 1; i < long; i++) cells.push(1, null)
  if (n === long && n > 1) cells.pop()
  for (let i = long; i < n; i++) cells.push(1)
  return cells
}
const chain = (n, last) => [1, ...Array.from({ length: 2 * n - 3 }, (_, i) => (i % 2 ? null : i === 2 * n - 4 ? last : 1))]
const size = (cells) => cells.filter((v) => v !== null).length
export default {
  level: 'easy',
  call: {
    name: 'canCutOut',
    takes: {
      large: { type: 'tree', label: 'Large mobile, level by level', min: -1000, max: 1000, least: 1, upTo: 50000, most: 10 },
      small: { type: 'tree', label: 'Small mobile, level by level', min: -1000, max: 1000, least: 1, upTo: 50000, most: 7 },
    },
    gives: 'bool',
  },
  examples: [
    { in: { large: [3, 5, 5, 2, 8, 2, 8, null, null, 1, 9], small: [5, 2, 8] }, out: true, why: 'Cut above the right 5: exactly 5, 2 and 8 fall down. Above the left 5 it would not work, because 1 and 9 hang below its 8.' },
    { in: { large: [3, 5, 6, 2, 8, null, null, null, null, 1], small: [5, 2, 8] }, out: false, why: 'The three figures are there and hang the right way, but a 1 falls down with them.' },
    { in: { large: [4, 9, 6, null, 7], small: [9, 7] }, out: false, why: 'In the large mobile the 7 hangs on the right of the 9, in the small one on the left.' },
  ],
  hidden: [
    { name: 'Both have one equal figure', in: { large: [6], small: [6] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'The right number, but not alone', in: { large: [6, null, 2], small: [6] }, breaks: 'Code that does not notice that more hangs below, or that writes down the numbers without the sides.', catches: ['Does not notice that more hangs below', 'Writes down the numbers without the sides'] },
    { name: 'Equal figures in a row', in: { large: [1, 1, null, 1, null, 1, null, 1], small: [1, 1, null, 1, null, 1] }, breaks: 'Code that tries only the first figure with the right number.', catches: ['Tries only the first figure with the right number'] },
    { name: 'Only the last figure differs', in: { large: [7, 5, 4, 2, 8], small: [5, 2, 9] }, breaks: '“And” where “or” is meant, or the other way round, in the one condition that matters here.' },
    { name: 'Only a figure at the bottom', in: { large: [8, 6, 7, 5, 4], small: [4] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'The parts lie apart', in: { large: [5, 9, 8, 2], small: [5, 2, 8] }, breaks: 'Code that searches and compares with one and the same function.', catches: ['Searches and compares with one and the same function'] },
    { name: 'One figure in between', in: { large: [6, 3, null, 4], small: [6, 4] }, breaks: 'Code that searches and compares with one and the same function.', catches: ['Searches and compares with one and the same function'] },
    { name: 'Equal figures, one more below', in: { large: [1, 1, 1, 1, 1, 1], small: [1, 1, 1, 1] }, breaks: 'Code that does not notice that more hangs below, or that writes down the numbers without the sides.', catches: ['Does not notice that more hangs below', 'Writes down the numbers without the sides'] },
    { name: 'Smallest and largest number', in: { large: [0, -1000, 1000, 1000], small: [-1000, 1000] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: '500 levels, one figure differs', in: { large: chain(500, 1), small: chain(300, 2) }, breaks: 'Code that searches and compares with one and the same function.', catches: ['Searches and compares with one and the same function'] },
    { name: 'Random, size 50,000', size: 50000, make: 'random', breaks: 'Code that does much more than it has to. This is the largest size there is.' },
    { name: 'Hardest, size 50,000', size: 50000, make: 'worst', breaks: 'Work that grows faster than it has to, on the input that makes the most of it.' },
  ],
  random(r, n = r.int(1, 10)) {
    const large = r.tree(n, 1, n > 11 ? 9 : 4), places = large.map((_, i) => i).filter((i) => large[i] !== null)
    let small = n > 11 ? [...large] : piece(large, r.pick(places))
    while (n <= 11 && size(small) > 7) small = piece(large, r.pick(places))
    const kind = r.int(1, 10)
    if (kind > 5 && kind < 8) small[small.length - 1] = r.int(1, 4)
    if (kind === 8 && small.length > 1) { small.pop(); while (small.at(-1) === null) small.pop() }
    if (kind > 8 && n <= 11) small = r.tree(r.int(1, 3), 1, 4)
    return { large, small }
  },
  worst: (n) => ({ large: deep(n), small: chain(Math.max(2, Math.min(240, n >> 2)), 2) }),
  approaches: [{ code: { js: `
function same(a, b) {
  if (!a || !b) return a === b;
  return a.value === b.value && same(a.left, b.left) && same(a.right, b.right);
}

function count(node) {
  return node ? count(node.left) + count(node.right) + 1 : 0;
}

function canCutOut(large, small) {
  const wanted = count(small);                               //@ wanted
  let found = false;
  function walk(node) {
    if (!node || found) return 0;
    const size = walk(node.left) + walk(node.right) + 1;     //@ size
    if (size === wanted && same(node, small)) found = true;  //@ compare
    return size;
  }
  walk(large);
  return found;                                              //@ end
}
` } }],
}
