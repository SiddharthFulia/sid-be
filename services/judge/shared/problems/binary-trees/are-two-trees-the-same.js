// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const trim = (cells) => { while (cells.at(-1) === null) cells.pop(); return cells }
const moveLast = (cells) => {
  const rest = [...cells], leaf = rest.pop(), left = rest.length % 2 === 1
  if (!rest.length) return [leaf]
  if (left) return [...rest, null, leaf]
  if (rest.at(-1) === null) rest.pop()
  return [...rest, leaf]
}
const branch = (n, last) => Array.from({ length: 2 * n - 2 }, (_, i) => (i && i % 2 === 0 ? null : i === 2 * n - 3 ? last : i % 50))
function deep(n) {
  const long = Math.min(n, 484), cells = [0]
  for (let i = 1; i < long; i++) cells.push(i, null)
  if (n === long && n > 1) cells.pop()
  for (let i = long; i < n; i++) cells.push(i % 1000)
  return cells
}
export default {
  level: 'easy',
  call: {
    name: 'isRightCopy',
    takes: {
      original: { type: 'tree', label: 'Original, level by level', min: -1000, max: 1000, least: 0, upTo: 100000, most: 9 },
      copy: { type: 'tree', label: 'Copy, level by level', min: -1000, max: 1000, least: 0, upTo: 100000, most: 9 },
    },
    gives: 'bool',
  },
  examples: [
    { in: { original: [8, 3, 12, null, 5, null, 14], copy: [8, 3, 12, null, 5, 14] }, out: false, why: 'The copy has all five values. But the 14 hangs on the left of the 12, and in the original it hangs on the right.' },
    { in: { original: [8, 3, 12, null, 5], copy: [8, 3, 12, null, 5] }, out: true, why: 'Four nodes, and each has the same value and the same place in both trees.' },
    { in: { original: [4, 2, 6], copy: [4, 2] }, out: false, why: 'The 6 was forgotten. Everything that is there is right, but something is missing.' },
    { in: { original: [], copy: [] }, out: true, why: 'Nothing was to be copied, and nothing is there.' },
  ],
  hidden: [
    { name: 'A copy of nothing', in: { original: [], copy: [1] }, breaks: 'Code that stops with true as soon as one of the two trees has nothing.', catches: ['Stops with true as soon as one of the two trees has nothing'] },
    { name: 'Nothing was copied', in: { original: [1], copy: [] }, breaks: 'Code that stops with true as soon as one of the two trees has nothing.', catches: ['Stops with true as soon as one of the two trees has nothing'] },
    { name: 'A smaller value in the root', in: { original: [9, 1, 2], copy: [7, 1, 2] }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'Another value far down', in: { original: [1, 2, 3, 4, null, null, 5, 6], copy: [1, 2, 3, 4, null, null, 5, 7] }, breaks: 'Code that is content when one of the two sides agrees.', catches: ['Is content when one of the two sides agrees'] },
    { name: 'Left and right swapped', in: { original: [1, 2, 3], copy: [1, 3, 2] }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'The same from left to right', in: { original: [2, 1], copy: [1, null, 2] }, breaks: 'Code that compares the values from left to right only.', catches: ['Compares the values from left to right only'] },
    { name: 'Equal values, other shape', in: { original: [5, 5, 5, 5], copy: [5, 5, 5, null, 5] }, breaks: 'Code that leaves out the empty places when writing the trees down.', catches: ['Leaves out the empty places when writing the trees down', 'Stops with true as soon as one of the two trees has nothing', 'Compares the values from left to right only', 'Is content when one of the two sides agrees'] },
    { name: 'Smallest and largest value', in: { original: [0, -1000, 1000], copy: [0, -1000, 1000] }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'The middle value on top or not', in: { original: [2, 1, 3], copy: [1, null, 2, null, 3] }, breaks: 'Code that compares the values from left to right only.', catches: ['Compares the values from left to right only'] },
    { name: '80 levels, only the lowest one wrong', in: { original: branch(80, 3), copy: branch(80, 4) }, breaks: 'Code that is content when one of the two sides agrees.', catches: ['Is content when one of the two sides agrees'] },
    { name: 'The same value on the other side', in: { original: [5, 1], copy: [5, null, 1] }, breaks: 'Code that leaves out the empty places when writing the trees down, or that stops with true as soon as one of the two trees has nothing.', catches: ['Leaves out the empty places when writing the trees down', 'Stops with true as soon as one of the two trees has nothing'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Code that is content when one of the two sides agrees.', catches: ['Is content when one of the two sides agrees'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Work that grows faster than it has to, on the input that makes the most of it.' },
  ],
  random(r, n = r.int(0, 9)) {
    const original = r.tree(n, 1, 6), copy = [...original], kind = r.int(1, 10)
    if (kind <= 5 || !n) return { original, copy }
    if (kind === 6) return { original, copy: r.tree(n, 1, 6) }
    if (kind === 7) return { original, copy: moveLast(copy) }
    if (kind === 8) { copy.pop(); return { original, copy: trim(copy) } }
    const places = copy.map((_, i) => i).filter((i) => copy[i] !== null)
    copy[r.pick(places)] = r.int(1, 6)
    return { original, copy }
  },
  worst: (n) => ({ original: deep(n), copy: deep(n) }),
  approaches: [{ code: { js: `
function isRightCopy(original, copy) {
  if (!original || !copy) return !original && !copy;   //@ empty
  if (original.value !== copy.value) return false;     //@ value unlike
  return isRightCopy(original.left, copy.left)         //@ left
      && isRightCopy(original.right, copy.right);      //@ right
}
` } }],
}
