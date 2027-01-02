// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function kidsOf(cells) {
  const kids = cells.map(() => [null, null])
  let at = 1
  cells.forEach((v, i) => { if (v !== null) for (const side of [0, 1]) { if (at < cells.length && cells[at] !== null) kids[i][side] = at; at++ } })
  return kids
}
function nest(cells) {
  const kids = kidsOf(cells), nodes = cells.map((v) => (v === null ? null : { v, l: null, r: null }))
  kids.forEach(([l, r], i) => { if (nodes[i]) { nodes[i].l = l === null ? null : nodes[l]; nodes[i].r = r === null ? null : nodes[r] } })
  return nodes[0] ?? null
}
function level(root) {
  const out = [], waiting = root ? [root] : []
  for (const node of waiting) { out.push(node ? node.v : null); if (node) waiting.push(node.l, node.r) }
  while (out.at(-1) === null) out.pop()
  return out
}
const flip = (node) => node && { v: node.v, l: flip(node.r), r: flip(node.l) }
const legs = (n) => { const out = [0]; for (let i = 1; i < n; i++) out.push(...(i === 1 ? [i, i] : [i, null, null, i])); return out }
function even(n) {
  const out = []
  for (let w = 1, left = n, d = 0; left > 0; left -= w, w *= 2, d++) {
    const m = Math.min(left, w)
    for (let k = 0; k < w; k++) out.push(k < Math.ceil(m / 2) || k >= w - Math.floor(m / 2) ? (Math.min(k, w - 1 - k) * 7 + d) % 1000 : null)
  }
  while (out.at(-1) === null) out.pop()
  return out
}
export default {
  level: 'easy',
  call: {
    name: 'isOwnMirror',
    takes: { root: { type: 'tree', label: 'Tree, level by level', min: -1000, max: 1000, least: 0, upTo: 20000, most: 11 } },
    gives: 'bool',
  },
  examples: [
    { in: { root: [5, 3, 3, 8, 1, 1, 8] }, out: true, why: 'When folded, 3 lies on 3, the outer 8 on the outer 8 and the inner 1 on the inner 1.' },
    { in: { root: [4, 6, 6, null, 2, null, 2] }, out: false, why: 'The values fit, the shape does not. On the left the 2 hangs on the inner side, on the right on the outer side.' },
    { in: { root: [2, 7, 7, 7, null, 7] }, out: false, why: 'All below the root are 7, but both lower ones hang on the left.' },
    { in: { root: [9] }, out: true, why: 'A root alone has nothing that could differ.' },
  ],
  hidden: [
    { name: 'Empty tree', in: { root: [] }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'Only a left child', in: { root: [2, 2] }, breaks: 'Code that checks only that the values from left to right read the same both ways.', catches: ['Reads each floor from both ends and leaves out the gaps', 'Checks only that the values from left to right read the same both ways'] },
    { name: 'Two different children', in: { root: [1, 2, 3] }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'The same side twice', in: { root: [1, 2, 2, 3, 4, 3, 4] }, breaks: 'Code that asks whether both sides are the same instead of mirrored.', catches: ['Asks whether both sides are the same instead of mirrored'] },
    { name: 'Only the inner pair differs', in: { root: [1, 2, 2, 3, 4, 5, 3] }, breaks: '“And” where “or” is meant, or the other way round, in the one condition that matters here.' },
    { name: 'A gap in the middle', in: { root: [1, 2, 2, 3, null, null, 3] }, breaks: 'Code that wants the two children of every node to be equal.', catches: ['Asks whether both sides are the same instead of mirrored', 'Wants the two children of every node to be equal'] },
    { name: 'All values equal, one gap', in: { root: [6, 6, 6, 6, 6, 6] }, breaks: 'Code that reads each floor from both ends and leaves out the gaps, or that checks only that the values from left to right read the same both ways.', catches: ['Reads each floor from both ends and leaves out the gaps', 'Checks only that the values from left to right read the same both ways'] },
    { name: 'Different only on the lowest floor', in: { root: [1, 2, 2, 3, 4, 4, 3, 5, null, null, 6, 6, null, null, 7] }, breaks: '“And” where “or” is meant, or the other way round, in the one condition that matters here.' },
    { name: 'Smallest and largest value', in: { root: [0, 1000, 1000, -1000, null, null, -1000] }, breaks: 'Code that wants the two children of every node to be equal, or that asks whether both sides are the same instead of mirrored.', catches: ['Asks whether both sides are the same instead of mirrored', 'Wants the two children of every node to be equal'] },
    { name: 'Two legs, 300 levels', in: { root: legs(300) }, breaks: 'Code that wants the two children of every node to be equal, or that asks whether both sides are the same instead of mirrored.', catches: ['Asks whether both sides are the same instead of mirrored', 'Wants the two children of every node to be equal'] },
    { name: 'Random, size 20,000', size: 20000, make: 'random', breaks: 'Code that does much more than it has to. This is the largest size there is.' },
    { name: 'Hardest, size 20,000', size: 20000, make: 'worst', breaks: 'Code that reads each floor from both ends and leaves out the gaps.', catches: ['Reads each floor from both ends and leaves out the gaps'] },
  ],
  random(r, n = r.int(0, 11)) {
    if (!n) return { root: [] }
    const big = n > 11, side = nest(r.tree((n - 1) >> 1, big ? -1000 : 1, big ? 1000 : 3)), tree = { v: r.int(1, 9), l: side, r: flip(side) }
    if (n % 2 === 0) { let at = tree; while (at.l) at = at.l; at.l = { v: 1, l: null, r: null } }
    if (!big && r.chance(0.5)) {
      const all = [tree]
      for (const x of all) all.push(...[x.l, x.r].filter(Boolean))
      const x = r.pick(all)
      if (r.chance(0.5)) x.v = r.int(1, 3); else [x.l, x.r] = [x.r, x.l]
    }
    return { root: level(tree) }
  },
  worst: (n) => ({ root: even(n) }),
  approaches: [{ code: { js: `
function isOwnMirror(root) {
  const waiting = root ? [[root.left, root.right]] : [];  //@ begin
  for (const [a, b] of waiting) {
    if (!a && !b) continue;                               //@ gap
    if (!a || !b || a.value !== b.value) return false;    //@ value unlike
    waiting.push([a.left, b.right]);                      //@ add
    waiting.push([a.right, b.left]);                      //@ add
  }
  return true;                                            //@ end
}
` } }],
}
